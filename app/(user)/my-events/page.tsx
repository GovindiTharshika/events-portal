import Link from "next/link";
import { Bus, CalendarPlus } from "lucide-react";

import { DateBadge, EventCover } from "@/components/event-card";
import { SiteFooter } from "@/components/site-footer";
import { createClient } from "@/lib/supabase/server";
import { buildTicketQrDataUrl, getTicketCode } from "@/lib/tickets";
import {
  type EventSummary,
  isPast,
  placeOf,
  shortDate,
  timeOf,
  timeRange,
  typeLabel,
} from "@/lib/event-display";
import { QrTicketPreview } from "./QrTicketPreview";
import { CancelRegistrationButton } from "./CancelRegistrationButton";

type Row = {
  id: string;
  created_at: string;
  event_id: string;
  user_id: string;
  events: (EventSummary & { meeting_url: string | null }) | null;
};

function calendarUrl(event: EventSummary) {
  const stamp = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const end = event.end_at ?? new Date(new Date(event.start_at).getTime() + 2 * 3600e3).toISOString();
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${stamp(event.start_at)}/${stamp(end)}`,
    location: placeOf(event),
    details: "SESC event · ticket in My tickets",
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
        <div className="mx-auto flex w-full max-w-[640px] flex-col items-start gap-4 px-4 pb-20 pt-14 md:px-6">
          <h1 className="text-[44px] font-extrabold leading-none tracking-tightest text-brand-ink">
            My tickets
          </h1>
          <p className="text-[17px] text-muted-foreground">
            Sign in with your SLIIT account to see the events you&apos;ve
            registered for.
          </p>
          <Link
            href="/auth/login?redirect=/my-events"
            className="press mt-2 inline-flex h-12 items-center rounded-full bg-brand px-7 text-[15px] font-bold text-white"
          >
            Sign in
          </Link>
        </div>
      </main>
    );
  }

  const { data, error } = (await supabase
    .from("event_registrations")
    .select(
      "id, created_at, event_id, user_id, events ( id, slug, title, type, start_at, end_at, location, color_code, flyer_image_url, meeting_url )",
    )
    .eq("user_id", user.id)
    .eq("status", "registered")
    .order("created_at", { ascending: false })) as {
    data: Row[] | null;
    error: unknown;
  };

  if (error) {
    console.error("Error loading my events", error);
  }

  const rows = (data ?? []).filter((row) => row.events !== null);

  const tickets = await Promise.all(
    rows.map(async (row) => ({
      row,
      event: row.events!,
      ticketCode: getTicketCode(row.id),
      qrDataUrl: await buildTicketQrDataUrl({
        registrationId: row.id,
        eventId: row.event_id,
        userId: row.user_id,
        issuedAt: row.created_at,
      }),
    })),
  );

  const upcoming = tickets
    .filter((t) => !isPast(t.event))
    .sort((a, b) => a.event.start_at.localeCompare(b.event.start_at));
  const past = tickets
    .filter((t) => isPast(t.event))
    .sort((a, b) => b.event.start_at.localeCompare(a.event.start_at));

  return (
    <main className="flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-4 pb-20 pt-8 md:px-6 md:pt-14">
        <header className="enter flex flex-col gap-3.5">
          <h1 className="text-[44px] font-extrabold leading-none tracking-tightest text-brand-ink md:text-[60px]">
            My tickets
          </h1>
          <p className="tabular text-[15px] text-muted-foreground">
            <b className="text-brand-ink">{upcoming.length}</b> upcoming ·{" "}
            <b className="text-brand-ink">{past.length}</b> past
          </p>
        </header>

        {tickets.length === 0 ? (
          <div className="animate-fade-in rounded-3xl bg-surface px-6 py-16 text-center">
            <p className="text-xl font-bold text-brand-ink">No tickets yet</p>
            <p className="mt-1 text-[15px] text-muted-foreground">
              Register for an event and your ticket shows up here.
            </p>
            <Link
              href="/events"
              className="press mt-5 inline-flex h-11 items-center rounded-full bg-brand px-6 text-sm font-bold text-white"
            >
              Browse events
            </Link>
          </div>
        ) : (
          <>
            {upcoming.length > 0 && (
              <ul className="flex flex-col gap-4">
                {upcoming.map(({ row, event, ticketCode, qrDataUrl }, i) => {
                  const isVisit = event.type === "industry_visit";
                  const when = `${shortDate(event.start_at)} · ${timeOf(event.start_at)}`;
                  return (
                    <li
                      key={row.id}
                      className="card-lift enter flex flex-col overflow-hidden rounded-3xl border border-line bg-white md:flex-row"
                      style={{ "--d": `${120 + i * 80}ms` } as React.CSSProperties}
                    >
                      <Link href={`/events/${event.slug}`} className="md:w-[220px] md:shrink-0">
                        <EventCover
                          event={event}
                          className="h-[160px] md:h-full md:min-h-[200px]"
                          titleClassName="text-[22px]"
                          sizes="220px"
                        >
                          <DateBadge iso={event.start_at} className="absolute left-4 top-4" />
                        </EventCover>
                      </Link>

                      <div className="flex min-w-0 flex-1 flex-col justify-center gap-3.5 p-5 md:p-7">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#E9F5EC] px-2.5 py-1 text-xs font-bold text-seat-ok">
                            Registered
                          </span>
                          <span className="text-[13px] text-subtle">
                            {typeLabel(event.type)}
                          </span>
                        </div>
                        <Link
                          href={`/events/${event.slug}`}
                          className="text-[22px] font-extrabold leading-tight tracking-[-0.03em] text-brand-ink hover:underline md:text-2xl"
                        >
                          {event.title}
                        </Link>
                        <dl className="tabular grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                          <div className="flex flex-col gap-0.5">
                            <dt className="text-muted-foreground">When</dt>
                            <dd className="font-bold text-brand-ink">
                              {shortDate(event.start_at)},{" "}
                              {timeRange(event.start_at, event.end_at)}
                            </dd>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <dt className="text-muted-foreground">Where</dt>
                            <dd className="font-bold text-brand-ink">{placeOf(event)}</dd>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <dt className="text-muted-foreground">Ticket</dt>
                            <dd className="font-bold tracking-[0.06em] text-brand-ink">
                              {ticketCode}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="flex flex-col justify-center gap-2.5 border-t-2 border-dashed border-line p-5 md:w-[240px] md:shrink-0 md:border-l-2 md:border-t-0 md:p-6">
                        {isVisit ? (
                          <div className="flex items-center gap-3 rounded-2xl bg-[#FDF3E2] p-3.5 text-[#8A4B0F]">
                            <Bus className="h-6 w-6 shrink-0" aria-hidden="true" />
                            <span className="text-sm leading-snug">
                              <b>Bus boarding pass.</b> Bring your physical NIC.
                            </span>
                          </div>
                        ) : event.type === "virtual" && event.meeting_url ? (
                          <a
                            href={event.meeting_url}
                            target="_blank"
                            rel="noreferrer"
                            className="press inline-flex h-11 items-center justify-center rounded-full bg-brand px-5 text-[15px] font-bold text-white"
                          >
                            Join session
                          </a>
                        ) : (
                          <QrTicketPreview
                            qrDataUrl={qrDataUrl}
                            title={event.title}
                            ticketCode={ticketCode}
                            when={when}
                          />
                        )}
                        <a
                          href={calendarUrl(event)}
                          target="_blank"
                          rel="noreferrer"
                          className="press inline-flex h-11 items-center justify-center gap-2 rounded-full border border-input px-5 text-[15px] font-semibold text-brand-ink"
                        >
                          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                          Add to calendar
                        </a>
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

            {past.length > 0 && (
              <section className="flex flex-col gap-4">
                <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-brand-ink">
                  Past
                </h2>
                <ul className="overflow-hidden rounded-3xl border border-line">
                  {past.map(({ row, event }) => (
                    <li key={row.id} className="border-b border-line last:border-b-0">
                      <Link
                        href={`/events/${event.slug}`}
                        className="flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-4 transition-colors hover:bg-surface md:px-6"
                      >
                        <span className="tabular w-28 text-sm text-muted-foreground">
                          {shortDate(event.start_at)}
                        </span>
                        <b className="min-w-0 flex-1 text-base text-brand-ink">{event.title}</b>
                        <span className="text-[13px] text-subtle">{typeLabel(event.type)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
      <SiteFooter />
    </main>
  );
}
