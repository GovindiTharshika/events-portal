import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { CalendarPlus } from "lucide-react";

import { BackLink } from "@/components/back-link";
import { Flyer } from "@/components/event-card";
import { SplitTitle } from "@/components/motion/split-title";
import { SiteFooter } from "@/components/site-footer";
import { createClient } from "@/lib/supabase/server";
import {
  type EventSummary,
  dayOf,
  eventLabel,
  isLive,
  isPast,
  longDate,
  monthOf,
  placeOf,
  timeOf,
  timeRange,
  weekdayOf,
} from "@/lib/event-display";
import { EventRegistrationSection } from "./EventRegistrationSection";
import {
  buildEventPageUrl,
  buildGoogleCalendarUrl,
  formatGoogleCalendarDate,
} from "./calendar";

function getSiteBaseUrl(): string | undefined {
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configuredSiteUrl) {
    return configuredSiteUrl;
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return vercelUrl.startsWith("http://") || vercelUrl.startsWith("https://")
      ? vercelUrl
      : `https://${vercelUrl}`;
  }

  return undefined;
}

function getCalendarUnavailableMessage(
  event: Pick<Event, "title" | "start_at" | "end_at">,
): string {
  const formattedStart = formatGoogleCalendarDate(event.start_at);
  const formattedEnd = formatGoogleCalendarDate(event.end_at);

  if (!formattedStart || !formattedEnd || formattedEnd <= formattedStart) {
    return "Google Calendar link is unavailable until valid start and end times are set for this event.";
  }

  if (event.title.trim().length === 0) {
    return "Google Calendar link is unavailable because required event details are missing or invalid.";
  }

  return "Google Calendar link is unavailable because this event's details exceed the safe calendar URL length limit.";
}

type Event = EventSummary & {
  description: string;
  capacity: number | null;
};

type PageProps = {
  params: Promise<{ slug: string }>;
};

function duration(startIso: string, endIso: string | null) {
  if (!endIso) return "";
  const minutes = Math.round(
    (new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000,
  );
  if (minutes <= 0) return "";
  if (minutes >= 24 * 60) {
    const days = Math.round(minutes / (24 * 60));
    return `${days} ${days === 1 ? "day" : "days"}`;
  }
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;
}

// Shared by generateMetadata and the page (one query per request). The
// meeting link is loaded separately, only for registered students.
const getEvent = cache(async (slug: string) => {
  const supabase = await createClient();

  return supabase
    .from("events")
    .select(
      "id, slug, title, description, type, category, start_at, end_at, location, flyer_image_url, color_code, capacity, status",
    )
    .eq("slug", slug)
    .single();
});

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const params = await props.params;
  const { data } = await getEvent(params.slug);

  if (!data || data.status !== "published") {
    return {};
  }

  const url = buildEventPageUrl(getSiteBaseUrl(), data.slug);
  const description =
    data.description?.trim() || `${data.title} — SESC Events Portal`;
  const image =
    data.flyer_image_url?.trim() ||
    new URL("/opengraph-image.png", url).toString();

  return {
    title: data.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: "SESC Events Portal",
      title: data.title,
      description,
      url,
      images: [{ url: image, alt: data.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: data.title,
      description,
      images: [image],
    },
  };
}

export default async function EventDetailPage(props: PageProps) {
  const params = await props.params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await getEvent(params.slug);

  if (error || !data || data.status !== "published") {
    notFound();
  }

  const event = data as Event;

  let registrationCount = 0;
  if (event.capacity !== null) {
    const { data: counts, error: countsError } = await supabase.rpc(
      "get_published_event_registration_counts",
    );
    if (countsError) {
      console.error("Error fetching event registration counts", countsError);
    } else {
      const count = ((counts ?? []) as { event_id: string; registered_count: number | string }[])
        .find((row) => row.event_id === event.id);
      registrationCount = Number(count?.registered_count) || 0;
    }
  }
  const remainingSeats = event.capacity === null
    ? null
    : Math.max(event.capacity - registrationCount, 0);

  let initiallyRegistered = false;
  let hasSecurityData = false;
  let studentName: string | null = null;
  let studentId: string | null = null;

  if (user) {
    const [{ data: registration }, { data: profile }] = await Promise.all([
      supabase
        .from("event_registrations")
        .select("id, status")
        .eq("event_id", event.id)
        .eq("user_id", user.id)
        .in("status", ["registered", "confirmed", "pending"])
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("full_name, student_id, nic_number, phone_number")
        .eq("id", user.id)
        .single(),
    ]);

    initiallyRegistered = Boolean(registration);
    hasSecurityData = Boolean(profile?.nic_number && profile?.phone_number);
    studentName =
      profile?.full_name?.trim() ||
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : null) ||
      user.email ||
      null;
    studentId = profile?.student_id ?? null;
  }

  // The meeting link is only for registered students. It lives in
  // event_meeting_links, which the database only lets admins and students with
  // a registered or confirmed registration read.
  let meetingUrl: string | null = null;
  if (initiallyRegistered && event.type === "virtual") {
    const { data: link } = await supabase
      .from("event_meeting_links")
      .select("meeting_url")
      .eq("event_id", event.id)
      .maybeSingle();
    meetingUrl = link?.meeting_url?.trim() || null;
  }

  const ended = isPast(event);

  // Add to Google Calendar (PR #76). The meeting link is only included for
  // registered students, the same people this page shows it to.
  const showMeetingUrl = event.type === "virtual" && Boolean(meetingUrl);

  // Share links (PR #87).
  const eventUrl = buildEventPageUrl(getSiteBaseUrl(), event.slug);
  const encodedEventUrl = encodeURIComponent(eventUrl);
  const shareLinks = [
    {
      label: "WhatsApp",
      href: `https://wa.me/?text=${encodeURIComponent(`${event.title} ${eventUrl}`)}`,
    },
    {
      label: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedEventUrl}`,
    },
    {
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedEventUrl}`,
    },
  ];
  const calendarUrl = buildGoogleCalendarUrl({
    title: event.title,
    description: event.description,
    type: event.type,
    start_at: event.start_at,
    end_at: event.end_at,
    location: event.location,
    meeting_url: meetingUrl,
    eventUrl,
    includeMeetingUrl: showMeetingUrl,
  });
  const calendarUnavailableMessage = calendarUrl
    ? null
    : getCalendarUnavailableMessage(event);
  const live = isLive(event);
  const isVisit = event.type === "industry_visit";
  const [startClock, startMeridiem] = timeOf(event.start_at).split(" ");
  const length = duration(event.start_at, event.end_at);

  const paragraphs = (event.description ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const [lead, ...rest] = paragraphs;

  const stamps = [
    {
      head: "Date",
      big: String(Number(dayOf(event.start_at))),
      small: `${monthOf(event.start_at).toLowerCase()}, ${weekdayOf(event.start_at)}`,
    },
    live
      ? { head: "Status", big: "Live", small: "now" }
      : ended
        ? { head: "Status", big: "Done", small: "ended" }
        : event.capacity
          ? { head: isVisit ? "Bus seats" : "Capacity", big: String(event.capacity), small: "seats" }
          : { head: "Entry", big: "Free", small: "open to all" },
    {
      head: "Starts",
      big: startClock,
      small: [startMeridiem, length].filter(Boolean).join(" · "),
    },
  ];

  const details = [
    { label: "Date", value: longDate(event.start_at) },
    { label: "Time", value: timeRange(event.start_at, event.end_at) },
    { label: event.type === "virtual" ? "Where" : "Venue", value: placeOf(event) },
    {
      label: isVisit ? "Bus" : "Seats",
      value:
        remainingSeats === null
          ? "Free"
          : remainingSeats === 0
            ? "Full"
            : `${remainingSeats} ${remainingSeats === 1 ? "seat" : "seats"} remaining · free`,
    },
  ];

  return (
    <main className="flex flex-1 flex-col">
      <section className="wrap pt-6 md:pt-10">
        <BackLink href="/events" label="All events" className="mb-8 md:mb-11" />

        <div className="grid grid-cols-12 items-end gap-x-5 gap-y-9">
          <div className="col-span-12 lg:col-span-8">
            <p className="eyebrow enter">
              {eventLabel(event)} · organised by SESC
              {live && (
                <span className="inline-flex items-center gap-2 text-ink">
                  · <span className="live-dot" aria-hidden="true" /> Live now
                </span>
              )}
            </p>
            <SplitTitle as="h1" mode="intro" className="t-ev balance max-w-[11em]">
              {event.title}
            </SplitTitle>
          </div>
          <dl
            className="enter col-span-12 grid grid-cols-3 gap-2.5 sm:flex lg:col-span-4 lg:justify-self-end"
            style={{ "--d": "160ms" } as React.CSSProperties}
          >
            {stamps.map((s) => (
              <div key={s.head} className="sbox sm:min-w-[94px]">
                <dt className="sbox-h">{s.head}</dt>
                <dd>
                  <span className="sbox-n tabular block">{s.big}</span>
                  <span className="sbox-s block">{s.small}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div
          className="fly-frame enter mt-12"
          style={{ "--d": "120ms" } as React.CSSProperties}
          aria-hidden="true"
        >
          <Flyer
            event={event}
            priority
            sizes="(min-width: 1000px) 34vw, 70vw"
            className="reveal-up"
          />
        </div>
      </section>

      <section className="wrap grid grid-cols-12 items-start gap-x-5 gap-y-16 pb-28 pt-[clamp(64px,8vw,120px)]">
        <div className="col-span-12 flex flex-col gap-[clamp(64px,7vw,104px)] lg:col-span-7">
          <section aria-labelledby="about-title">
            <p className="eyebrow" id="about-title">
              About
            </p>
            {lead ? (
              <>
                <p className="t-l max-w-[22em] whitespace-pre-line">{lead}</p>
                {rest.map((p, i) => (
                  <p
                    key={i}
                    className="mt-[18px] max-w-[52ch] whitespace-pre-line leading-[1.45] text-mut"
                  >
                    {p}
                  </p>
                ))}
              </>
            ) : (
              <p className="t-l max-w-[22em] text-mut">
                Details are on the way. Check back closer to the day.
              </p>
            )}
          </section>

          <section aria-labelledby="join-title">
            <p className="eyebrow" id="join-title">
              How to join
            </p>
            <p className="t-l max-w-[22em]">
              {event.type === "virtual"
                ? "This is an online session."
                : isVisit
                  ? "Bring your physical NIC."
                  : "Show your QR code at the door."}
            </p>
            <p className="mt-[18px] max-w-[52ch] leading-[1.45] text-mut">
              {event.type === "virtual" && meetingUrl ? (
                <>
                  You&apos;re registered. Join with this link when it starts:{" "}
                  <a
                    href={meetingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="lnk break-all text-base"
                  >
                    {meetingUrl}
                  </a>
                </>
              ) : event.type === "virtual" && initiallyRegistered ? (
                "You're registered. The joining link will appear on your ticket in My Events once the organisers add it."
              ) : event.type === "virtual" ? (
                "The joining link is shared with registered students and appears on your ticket in My Events."
              ) : isVisit ? (
                "It is checked at the company gate. Seats on the bus are kept for registered students, so register before the day."
              ) : (
                "Your ticket and its QR code are in My Events. Please arrive a few minutes early."
              )}
            </p>
          </section>
        </div>

        <aside
          id="register"
          aria-label="Event details and registration"
          className="ev-card enter order-first col-span-12 scroll-mt-8 lg:sticky lg:top-8 lg:order-none lg:col-start-9 lg:col-end-13"
          style={{ "--d": "200ms" } as React.CSSProperties}
        >
          <dl className="fl mb-5">
            {details.map((d) => (
              <div key={d.label}>
                <dt>{d.label}</dt>
                <dd className="tabular">{d.value}</dd>
              </div>
            ))}
          </dl>
          {ended ? (
            <>
              <button type="button" className="btn-fill btn-block" disabled>
                {initiallyRegistered ? "You were registered" : "This event has ended"}
              </button>
              <p className="note">Registration is closed because this event has ended.</p>
            </>
          ) : (
            <>
              <EventRegistrationSection
                eventType={event.type}
                slug={event.slug}
                isLoggedIn={Boolean(user)}
                initiallyRegistered={initiallyRegistered}
                hasSecurityData={hasSecurityData}
                isFull={remainingSeats === 0}
                studentName={studentName}
                studentId={studentId}
              />
              {calendarUrl ? (
                <a
                  href={calendarUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-line btn-block mt-2.5"
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                  Add to Google Calendar
                </a>
              ) : (
                <>
                  <button type="button" className="btn-line btn-block mt-2.5" disabled>
                    <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                    Add to Google Calendar
                  </button>
                  <p className="note">{calendarUnavailableMessage}</p>
                </>
              )}
            </>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-hair pt-4 text-sm">
            <span className="text-mut">Share</span>
            {shareLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Share on ${link.label}`}
                className="lnk"
              >
                {link.label}
              </a>
            ))}
          </div>
        </aside>
      </section>
      <SiteFooter />
    </main>
  );
}
