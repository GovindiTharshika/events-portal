"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { sendRegistrationEmail } from "@/lib/email";
import { getTicketCode } from "@/lib/tickets";

type RegisterResult =
  | {
      ok: true;
      ticket: {
        registrationId: string;
        ticketCode: string;
        walletPath: string;
      };
    }
  | {
      ok: false;
      error:
        | "NOT_AUTHENTICATED"
        | "SECURITY_DATA_REQUIRED"
        | "EVENT_NOT_AVAILABLE"
        | "REGISTRATION_CLOSED"
        | "EVENT_FULL"
        | "ALREADY_REGISTERED"
        | "PREVIOUSLY_CANCELLED"
        | "UNKNOWN_ERROR";
    };

type CancelRegistrationResult =
  | { ok: true }
  | {
      ok: false;
      error: "NOT_AUTHENTICATED" | "NOT_CANCELLABLE" | "UNKNOWN_ERROR";
    };

const securityDataSchema = z.object({
  // Old format 991234567V or new 12-digit format.
  nicNumber: z
    .string()
    .trim()
    .regex(/^(\d{9}[vVxX]|\d{12})$/, "Invalid NIC number"),
  phoneNumber: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ]{9,15}$/, "Invalid phone number"),
});

function revalidateEventPaths() {
  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath("/(public)/events/[slug]", "page");
  revalidatePath("/my-events");
}

export async function updateSecurityData(nicNumber: string, phoneNumber: string) {
  const parsed = securityDataSchema.safeParse({ nicNumber, phoneNumber });
  if (!parsed.success) {
    return { ok: false, error: "INVALID_INPUT" };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "NOT_AUTHENTICATED" };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      nic_number: parsed.data.nicNumber,
      phone_number: parsed.data.phoneNumber,
    })
    .eq("id", user.id);

  if (error) {
    console.error("Error updating security data", error);
    return { ok: false, error: "UPDATE_FAILED" };
  }

  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath("/my-events");

  return { ok: true };
}

export async function registerForEvent(slug: string): Promise<RegisterResult> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "NOT_AUTHENTICATED" };
  }

  const ensuredEmail = user.email?.trim().toLowerCase() ?? null;
  const ensuredFullName =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name.trim()
      : null;

  // Only creates a missing profile; never overwrites a name saved in Settings.
  const { error: profileEnsureError } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      email: ensuredEmail,
      full_name: ensuredFullName,
    },
    { onConflict: "id", ignoreDuplicates: true },
  );

  if (profileEnsureError) {
    console.error("Error ensuring profile during registration", profileEnsureError);
  }

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select(
      "id, slug, title, type, start_at, end_at, location, status",
    )
    .eq("slug", slug)
    .single();

  if (eventError || !event || event.status !== "published") {
    return { ok: false, error: "EVENT_NOT_AVAILABLE" };
  }

  // Registration closes when the event ends (or starts, if it has no end time).
  const closesAt = new Date(event.end_at ?? event.start_at).getTime();
  if (Number.isNaN(closesAt) || closesAt <= Date.now()) {
    return { ok: false, error: "REGISTRATION_CLOSED" };
  }

  // Industry visits need a NIC and phone on the profile. The insert policy
  // (public.can_self_register) enforces the same rule in the database.
  if (event.type === "industry_visit") {
    const { data: securityProfile } = await supabase
      .from("profiles")
      .select("nic_number, phone_number")
      .eq("id", user.id)
      .maybeSingle();

    if (
      !securityProfile?.nic_number?.trim() ||
      !securityProfile?.phone_number?.trim()
    ) {
      return { ok: false, error: "SECURITY_DATA_REQUIRED" };
    }
  }

  const { data: insertedRegistration, error: insertError } = await supabase
    .from("event_registrations")
    .insert({
      event_id: event.id,
      user_id: user.id,
      status: "registered",
    })
    .select("id, created_at")
    .single();

  if (insertError) {
    if (insertError.code === "P0001" && insertError.message === "EVENT_FULL") {
      return { ok: false, error: "EVENT_FULL" };
    }

    if (insertError.code === "23505") {
      const { data: existingRegistration } = await supabase
        .from("event_registrations")
        .select("id, status")
        .eq("event_id", event.id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (existingRegistration?.id && existingRegistration.status === "registered") {
        revalidateEventPaths();
        return {
          ok: true,
          ticket: {
            registrationId: existingRegistration.id,
            ticketCode: getTicketCode(existingRegistration.id),
            walletPath: "/my-events",
          },
        };
      }

      if (existingRegistration?.status === "cancelled") {
        return { ok: false, error: "PREVIOUSLY_CANCELLED" };
      }

      return { ok: false, error: "ALREADY_REGISTERED" };
    }
    console.error("Error inserting registration", insertError);
    return { ok: false, error: "UNKNOWN_ERROR" };
  }

  if (!insertedRegistration) {
    return { ok: false, error: "UNKNOWN_ERROR" };
  }

  try {
    const email = user.email;
    if (email) {
      const baseUrl =
        process.env.NEXT_PUBLIC_SITE_URL ??
        (process.env.VERCEL_URL
          ? `https://${process.env.VERCEL_URL}`
          : "https://events.sliitsesc.org");

      const eventUrl = `${baseUrl}/events/${event.slug}`;

      // Readable now that this student is registered (event_meeting_links RLS).
      let meetingUrl: string | null = null;
      if (event.type === "virtual") {
        const { data: link } = await supabase
          .from("event_meeting_links")
          .select("meeting_url")
          .eq("event_id", event.id)
          .maybeSingle();
        meetingUrl = link?.meeting_url ?? null;
      }

      const locationLabel =
        meetingUrl != null
          ? `Online – ${meetingUrl}`
          : event.location ?? "Onsite";

      await sendRegistrationEmail({
        to: email,
        eventTitle: event.title,
        startAt: event.start_at,
        endAt: event.end_at,
        locationLabel,
        eventUrl,
      });
    }
  } catch (error) {
    console.error("Error sending registration email", error);
  }

  revalidateEventPaths();

  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath(`/events/${slug}`);
  revalidatePath("/my-events");

  return {
    ok: true,
    ticket: {
      registrationId: insertedRegistration.id,
      ticketCode: getTicketCode(insertedRegistration.id),
      walletPath: "/my-events",
    },
  };
}

export async function cancelRegistration(
  registrationId: string,
): Promise<CancelRegistrationResult> {
  const parsedId = z.string().uuid().safeParse(registrationId);
  if (!parsedId.success) {
    return { ok: false, error: "NOT_CANCELLABLE" };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "NOT_AUTHENTICATED" };
  }

  const { data: cancelled, error } = await supabase.rpc(
    "cancel_event_registration",
    { p_registration_id: parsedId.data },
  );

  if (error) {
    console.error("Error cancelling registration", error);
    return { ok: false, error: "UNKNOWN_ERROR" };
  }

  if (!cancelled) {
    return { ok: false, error: "NOT_CANCELLABLE" };
  }

  revalidateEventPaths();

  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath("/my-events");

  return { ok: true };
}

