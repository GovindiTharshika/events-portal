import Link from "next/link";

import { createClient } from "@/lib/supabase/server";
import { buildTicketQrDataUrl, getTicketCode } from "@/lib/tickets";
import { cn } from "@/lib/utils";
import { QrTicketPreview } from "./QrTicketPreview";
import { CancelRegistrationButton } from "./CancelRegistrationButton";
import { EventFeedbackButton } from "./EventFeedbackButton";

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
  events: {
    id: string;
    slug: string;
    title: string;
    type: "onsite" | "virtual" | "industry_visit";
    start_at: string;
    end_at: string | null;
    location: string | null;
    color_code: string | null;
    status: string;
  } | null;
};

function formatDateRange(startIso: string, endIso: string | null) {
  const start = new Date(startIso);

  const dateFormatter = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const timeFormatter = new Intl.DateTimeFormat("en", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (!endIso) {
    return `${dateFormatter.format(start)} · ${timeFormatter.format(start)}`;
  }

  const end = new Date(endIso);

  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();

  if (sameDay) {
    return `${dateFormatter.format(start)} · ${timeFormatter.format(start)} – ${timeFormatter.format(end)}`;
  }

  return `${dateFormatter.format(start)} – ${dateFormatter.format(end)}`;
}

export default async function MyEventsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <main className="min-h-screen w-full flex justify-center">
        <div className="w-full max-w-3xl px-5 py-10">
          <h1 className="text-2xl font-bold mb-2">My events</h1>
          <p className="text-sm text-muted-foreground">
            Please{" "}
            <Link
              href="/auth/login"
              className="font-medium underline underline-offset-4"
            >
              log in
            </Link>{" "}
            to see the events you&apos;ve registered for.
          </p>
        </div>
      </main>
    );
  }

  const { data, error } = (await supabase
    .from("event_registrations")
    .select(
      "id, created_at, event_id, user_id, status, attended, events ( id, slug, title, type, start_at, end_at, location, color_code, status )",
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

  const walletTickets = await Promise.all(
    rows.map(async (row) => {
      const event = row.events!;
      const ticketCode = getTicketCode(row.id);
      const qrDataUrl = await buildTicketQrDataUrl({
        registrationId: row.id,
        eventId: row.event_id,
        userId: row.user_id,
        issuedAt: row.created_at,
      });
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
        row,
        event,
        ticketCode,
        qrDataUrl,
        submittedRating,
        hasSubmittedFeedback,
        showFeedbackAction: eligibleForFeedback || hasSubmittedFeedback,
      };
    }),
  );

  return (
    <main className="min-h-screen w-full flex justify-center">
      <div className="w-full max-w-3xl px-5 py-10 flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold tracking-tight">My events</h1>
          <p className="text-sm text-muted-foreground">
            Events you&apos;ve registered for with your SESC Events account.
          </p>
        </header>

        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            You haven&apos;t registered for any events yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {walletTickets.map((item) => {
              const {
                row,
                event,
                ticketCode,
                qrDataUrl,
                submittedRating,
                hasSubmittedFeedback,
                showFeedbackAction,
              } = item;

              const accentColor =
                event.color_code &&
                /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(event.color_code)
                  ? event.color_code
                  : "#4f46e5";

              return (
                <li key={row.id}>
                  <div className="rounded-lg border bg-card hover:shadow-md transition-shadow overflow-hidden">
                    <div
                      className="h-1 w-full"
                      style={{ backgroundColor: accentColor }}
                    />
                    <Link
                      href={`/events/${event.slug}`}
                      className="block p-4 flex flex-col gap-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base font-semibold line-clamp-2">
                          {event.title}
                        </h2>
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium capitalize",
                            event.type === "virtual"
                              ? "bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-950/40 dark:text-blue-200 dark:border-blue-900"
                              : event.type === "industry_visit"
                                ? "bg-orange-50 text-orange-700 border-orange-100 dark:bg-orange-950/40 dark:text-orange-200 dark:border-orange-900"
                                : "bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-900",
                          )}
                        >
                          {event.type === "industry_visit"
                            ? "industry visit"
                            : event.type}
                        </span>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
                        <div className="flex flex-col gap-2">
                          <p className="text-xs text-muted-foreground">
                            {formatDateRange(event.start_at, event.end_at)}
                          </p>
                          {event.location && (
                            <p className="text-xs text-muted-foreground line-clamp-1">
                              {event.type === "virtual"
                                ? "Online · "
                                : event.type === "industry_visit"
                                  ? "Industry Visit · "
                                  : "Onsite · "}
                              {event.location}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            Ticket code:{" "}
                            <span className="font-medium">{ticketCode}</span>
                          </p>
                        </div>
                        {event.type === "industry_visit" ? (
                          <div className="flex flex-col items-center justify-center p-4 bg-orange-50 border-2 border-dashed border-orange-200 rounded-lg dark:bg-orange-950/20 dark:border-orange-900/50">
                            <span className="text-3xl mb-1">🚌</span>
                            <h3 className="font-bold text-orange-900 dark:text-orange-500 text-sm md:text-base">
                              Bus Boarding Pass
                            </h3>
                            <p className="text-center text-xs text-orange-800 dark:text-orange-400 mt-1 max-w-[220px]">
                              Bring your physical <strong>NIC</strong>.
                            </p>
                          </div>
                        ) : (
                          <QrTicketPreview
                            qrDataUrl={qrDataUrl}
                            title={event.title}
                          />
                        )}
                      </div>
                      {event.type !== "industry_visit" && (
                        <p className="text-xs text-muted-foreground">
                          Show this QR code at check-in.
                        </p>
                      )}
                    </Link>
                    {showFeedbackAction && (
                      <EventFeedbackButton
                        eventId={event.id}
                        eventTitle={event.title}
                        initiallySubmitted={hasSubmittedFeedback}
                        initialRating={submittedRating}
                      />
                    )}
                    <CancelRegistrationButton
                      registrationId={row.id}
                      eventTitle={event.title}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
