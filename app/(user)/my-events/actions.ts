"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const MAX_FEEDBACK_COMMENT_LENGTH = 2000;

export type SubmitFeedbackInput = {
  eventId: string;
  rating: number;
  comment?: string | null;
};

export type SubmitFeedbackResult =
  | {
      ok: true;
      feedback: {
        id: string;
        rating: number;
        comment: string | null;
      };
    }
  | {
      ok: false;
      error:
        | "NOT_AUTHENTICATED"
        | "INVALID_INPUT"
        | "INVALID_RATING"
        | "NOT_ELIGIBLE"
        | "EVENT_NOT_ENDED"
        | "ALREADY_SUBMITTED"
        | "UNKNOWN_ERROR";
      message: string;
    };

const eventIdSchema = z.string().uuid("Invalid event identifier.");
const ratingSchema = z
  .number()
  .int("Rating must be a whole number between 1 and 5.")
  .min(1, "Rating must be between 1 and 5.")
  .max(5, "Rating must be between 1 and 5.");

function normalizeFeedbackComment(
  comment: string | null | undefined,
): string | null {
  if (typeof comment !== "string") {
    return null;
  }

  const trimmed = comment.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isPastEvent(
  event: { start_at: string; end_at: string | null },
  now: Date = new Date(),
): boolean {
  const effectiveEnd = event.end_at ?? event.start_at;
  const endTimeMs = new Date(effectiveEnd).getTime();
  return Number.isFinite(endTimeMs) && endTimeMs <= now.getTime();
}

export async function submitEventFeedback(
  input: SubmitFeedbackInput,
): Promise<SubmitFeedbackResult> {
  const parsedEventId = eventIdSchema.safeParse(input?.eventId);
  if (!parsedEventId.success) {
    return {
      ok: false,
      error: "INVALID_INPUT",
      message:
        parsedEventId.error.issues[0]?.message ?? "Invalid event identifier.",
    };
  }

  const parsedRating = ratingSchema.safeParse(input?.rating);
  if (!parsedRating.success) {
    return {
      ok: false,
      error: "INVALID_RATING",
      message: "Please select a rating between 1 and 5.",
    };
  }

  if (
    input?.comment !== undefined &&
    input?.comment !== null &&
    typeof input.comment !== "string"
  ) {
    return {
      ok: false,
      error: "INVALID_INPUT",
      message: "Comment must be plain text.",
    };
  }

  const normalizedComment = normalizeFeedbackComment(input?.comment);
  if (
    normalizedComment !== null &&
    normalizedComment.length > MAX_FEEDBACK_COMMENT_LENGTH
  ) {
    return {
      ok: false,
      error: "INVALID_INPUT",
      message: `Comment must be ${MAX_FEEDBACK_COMMENT_LENGTH} characters or fewer.`,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      error: "NOT_AUTHENTICATED",
      message: "Please log in to submit feedback.",
    };
  }

  const { data: registration, error: registrationError } = await supabase
    .from("event_registrations")
    .select("id, status, attended, events ( id, status, start_at, end_at )")
    .eq("event_id", parsedEventId.data)
    .eq("user_id", user.id)
    .maybeSingle();

  if (registrationError) {
    console.error("Error verifying feedback eligibility", registrationError);
    return {
      ok: false,
      error: "UNKNOWN_ERROR",
      message: "Unable to verify your event attendance. Please try again.",
    };
  }

  const joinedEvent = Array.isArray(registration?.events)
    ? (registration.events[0] ?? null)
    : (registration?.events ?? null);

  if (!registration || !joinedEvent) {
    return {
      ok: false,
      error: "NOT_ELIGIBLE",
      message: "Only registered attendees can submit feedback for this event.",
    };
  }

  if (
    registration.status !== "registered" &&
    registration.status !== "confirmed"
  ) {
    return {
      ok: false,
      error: "NOT_ELIGIBLE",
      message: "Only active attendees can submit feedback for this event.",
    };
  }

  if (registration.attended !== true) {
    return {
      ok: false,
      error: "NOT_ELIGIBLE",
      message: "Only students who attended this event can submit feedback.",
    };
  }

  if (!joinedEvent.status || joinedEvent.status === "draft") {
    return {
      ok: false,
      error: "NOT_ELIGIBLE",
      message: "Feedback is not available for this event.",
    };
  }

  if (!isPastEvent(joinedEvent)) {
    return {
      ok: false,
      error: "EVENT_NOT_ENDED",
      message: "Feedback can only be submitted after the event has ended.",
    };
  }

  const { data: existingFeedback, error: existingError } = await supabase
    .from("feedback")
    .select("id")
    .eq("event_id", parsedEventId.data)
    .eq("user_id", user.id)
    .maybeSingle();

  if (existingError) {
    console.error("Error checking existing feedback", existingError);
    return {
      ok: false,
      error: "UNKNOWN_ERROR",
      message: "Unable to submit feedback right now. Please try again.",
    };
  }

  if (existingFeedback) {
    return {
      ok: false,
      error: "ALREADY_SUBMITTED",
      message: "You have already submitted feedback for this event.",
    };
  }

  const { data: inserted, error: insertError } = await supabase
    .from("feedback")
    .insert({
      event_id: parsedEventId.data,
      user_id: user.id,
      rating: parsedRating.data,
      comment: normalizedComment,
    })
    .select("id, rating, comment")
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      return {
        ok: false,
        error: "ALREADY_SUBMITTED",
        message: "You have already submitted feedback for this event.",
      };
    }

    if (insertError.code === "23514") {
      return {
        ok: false,
        error: "INVALID_RATING",
        message: "Please select a rating between 1 and 5.",
      };
    }

    if (insertError.code === "42501") {
      return {
        ok: false,
        error: "NOT_ELIGIBLE",
        message: "You are not eligible to submit feedback for this event.",
      };
    }

    console.error("Error inserting feedback", insertError);
    return {
      ok: false,
      error: "UNKNOWN_ERROR",
      message: "Unable to submit feedback right now. Please try again.",
    };
  }

  if (!inserted) {
    return {
      ok: false,
      error: "UNKNOWN_ERROR",
      message: "Unable to submit feedback right now. Please try again.",
    };
  }

  revalidatePath("/my-events");

  return {
    ok: true,
    feedback: {
      id: inserted.id,
      rating: inserted.rating,
      comment: inserted.comment,
    },
  };
}
