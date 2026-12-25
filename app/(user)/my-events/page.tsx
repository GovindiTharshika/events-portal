import Link from "next/link";

import { SplitTitle } from "@/components/motion/split-title";
import { SiteFooter } from "@/components/site-footer";
import { createClient } from "@/lib/supabase/server";
import { buildTicketQrDataUrl, getTicketCode } from "@/lib/tickets";
import {
  type EventSummary,
  isPast,
  placeOf,
  shortDate,
  timeRange,
} from "@/lib/event-display";
import { TicketList, type Ticket } from "./TicketList";

function isEligibleForFeedback(params: {
  registrationStatus: string;
  attended: boolean;
  eventStatus: string;
  startAt: string;
  endAt: string | null;
  hasSubmittedFeedback: boolean;
  now: Date;
}): boolean {
  if (
    params.hasSubmittedFeedback ||
    (params.registrationStatus !== "registered" &&
      params.registrationStatus !== "confirmed") ||
    params.attended !== true ||
    !params.eventStatus ||
    params.eventStatus === "draft"
  ) {
    return false;
  }

  const endTimeMs = new Date(params.endAt ?? params.startAt).getTime();
  return Number.isFinite(endTimeMs) && endTimeMs <= params.now.getTime();
}

type Row = {
  id: string;
  created_at: string;
  event_id: string;
  user_id: string;
  status: string;
  attended: boolean;
  events: (EventSummary & { status: string }) | null;
};

function calendarUrl(event: EventSummary) {
  const stamp = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const end = event.end_at ?? new Date(new Date(event.start_at).getTime() + 2 * 3600e3).toISOString();
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${stamp(event.start_at)}/${stamp(end)}`,
    location: placeOf(event),
    details: "SESC event · ticket in My Events",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export default async function MyEventsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <main className="flex flex-1 flex-col">
        <section className="wrap pb-24 pt-10 md:pt-14">
          <p className="eyebrow">My Events</p>
          <h1 className="t-2xl balance max-w-[8em]">Your tickets live here</h1>
          <p className="mt-7 max-w-[36ch] text-sm text-mut">
            Sign in with your SLIIT account to see the events you&apos;ve
            registered for and open their tickets.
          </p>
          <Link href="/auth/login?redirect=/my-events" className="btn-fill mt-8">
            Sign in
          </Link>
        </section>
        <div className="mt-auto">
          <SiteFooter />
        </div>
      </main>
    );
  }

  const { data, error } = (await supabase
    .from("event_registrations")
    .select(
      "id, created_at, event_id, user_id, status, attended, events ( id, slug, title, type, category, start_at, end_at, location, color_code, flyer_image_url, status )",
    )
    .eq("user_id", user.id)
    .in("status", ["registered", "confirmed"])
    .order("created_at", { ascending: false })) as {
    data: Row[] | null;
    error: unknown;
  };

  if (error) {
    console.error("Error loading my events", error);
  }

  const { data: feedbackRows, error: feedbackError } = await supabase
    .from("feedback")
    .select("event_id, rating")
    .eq("user_id", user.id);

  if (feedbackError) {
    console.error("Error loading submitted feedback", feedbackError);
  }

  const feedbackRatingByEventId = new Map<string, number>();
  for (const feedback of feedbackRows ?? []) {
    if (
      typeof feedback.event_id === "string" &&
      typeof feedback.rating === "number"
    ) {
      feedbackRatingByEventId.set(feedback.event_id, feedback.rating);
    }
  }

  const now = new Date();
  const rows = data?.filter((row) => row.events !== null) ?? [];

  // Meeting links are stored separately; the database only returns links for
  // events this student is registered for.
  const virtualEventIds = rows
    .filter((row) => row.events!.type === "virtual")
    .map((row) => row.events!.id);
  const meetingUrlByEventId = new Map<string, string>();
  if (virtualEventIds.length > 0) {
    const { data: links, error: linksError } = await supabase
      .from("event_meeting_links")
      .select("event_id, meeting_url")
      .in("event_id", virtualEventIds);

    if (linksError) {
      console.error("Error loading meeting links", linksError);
    }
    for (const link of links ?? []) {
      meetingUrlByEventId.set(link.event_id, link.meeting_url);
    }
  }

  const tickets: Ticket[] = await Promise.all(
    rows.map(async (row) => {
      const event = {
        ...row.events!,
        meeting_url: meetingUrlByEventId.get(row.events!.id) ?? null,
      };
      const submittedRating = feedbackRatingByEventId.get(event.id) ?? null;
      const hasSubmittedFeedback = submittedRating !== null;
      const eligibleForFeedback = isEligibleForFeedback({
        registrationStatus: row.status,
        attended: row.attended,
        eventStatus: event.status,
        startAt: event.start_at,
        endAt: event.end_at,
        hasSubmittedFeedback,
        now,
      });

      return {
        id: row.id,
        code: getTicketCode(row.id),
        qrDataUrl: await buildTicketQrDataUrl({
          registrationId: row.id,
          eventId: row.event_id,
          userId: row.user_id,
          issuedAt: row.created_at,
        }),
        past: isPast(event),
        calendarUrl: calendarUrl(event),
        date: shortDate(event.start_at),
        time: timeRange(event.start_at, event.end_at),
        place: placeOf(event),
        event,
        submittedRating,
        hasSubmittedFeedback,
        showFeedbackAction: eligibleForFeedback || hasSubmittedFeedback,
      };
    }),
  );

  const upcoming = tickets
    .filter((t) => !t.past)
    .sort((a, b) => a.event.start_at.localeCompare(b.event.start_at));
  const past = tickets
    .filter((t) => t.past)
    .sort((a, b) => b.event.start_at.localeCompare(a.event.start_at));

  return (
    <main className="flex flex-1 flex-col">
      <section className="wrap pt-10 md:pt-14">
        <p className="eyebrow">My Events</p>
        <SplitTitle as="h1" mode="intro" className="t-2xl">
          Your tickets
        </SplitTitle>
        {tickets.length === 0 ? (
          <div className="pb-24">
            <p className="mt-7 max-w-[36ch] text-sm text-mut">
              Register for an event and its ticket shows up here, with the QR
              code you show at the door.
            </p>
            <Link href="/events" className="btn-fill mt-8">
              Browse events
            </Link>
          </div>
        ) : (
          <>
            <p className="enter mt-7 max-w-[36ch] text-sm text-mut" style={{ "--d": "120ms" } as React.CSSProperties}>
              Tap a ticket to flip it. Show the QR code at the door.
            </p>
            <TicketList upcoming={upcoming} past={past} />
          </>
        )}
      </section>
      <div className="mt-auto">
        <SiteFooter />
      </div>
    </main>
  );
}
