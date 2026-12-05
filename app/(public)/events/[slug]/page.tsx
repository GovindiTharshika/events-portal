import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Info } from "lucide-react";

import { DateBadge, EventCover } from "@/components/event-card";
import { SiteFooter } from "@/components/site-footer";
import { createClient } from "@/lib/supabase/server";
import {
  type EventSummary,
  isPast,
  longDate,
  placeOf,
  timeRange,
  typeLabel,
} from "@/lib/event-display";
import { EventRegistrationSection } from "./EventRegistrationSection";

type Event = EventSummary & {
  description: string;
  meeting_url: string | null;
  capacity: number | null;
};

type PageProps = {
  params: Promise<{ slug: string }>;
};

const typeAccent: Record<Event["type"], string> = {
  onsite: "text-brand",
  virtual: "text-[#0F766E]",
  industry_visit: "text-seat-low",
};

export default async function EventDetailPage(props: PageProps) {
  const params = await props.params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from("events")
    .select(
      "id, slug, title, description, type, start_at, end_at, location, meeting_url, flyer_image_url, color_code, capacity, status",
    )
    .eq("slug", params.slug)
    .single();

  if (error || !data || data.status !== "published") {
    notFound();
  }

  const event = data as Event;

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

  const ended = isPast(event);
  const isVisit = event.type === "industry_visit";

  const details = [
    { label: "Date", value: longDate(event.start_at) },
    { label: "Time", value: timeRange(event.start_at, event.end_at) },
    { label: event.type === "virtual" ? "Where" : "Venue", value: placeOf(event) },
    {
      label: isVisit ? "Bus seats" : "Capacity",
      value: event.capacity ? `${event.capacity} seats` : "Open",
    },
  ];

  return (
    <main className="flex flex-1 flex-col">
      <div className="mx-auto w-full max-w-[1200px] px-4 pt-6 md:px-6 md:pt-8">
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-brand-ink"
        >
          <ArrowLeft className="h-4 w-4" /> All events
        </Link>
      </div>

      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-10 px-4 pb-20 pt-5 md:px-6 lg:flex-row lg:items-start lg:gap-12">
        <article className="flex min-w-0 flex-col gap-8 lg:flex-[1.7]">
          <EventCover
            event={event}
            priority
            fit="contain"
            sizes="(min-width: 1024px) 60vw, 100vw"
            className="enter aspect-[16/9] min-h-[220px] rounded-[26px]"
            titleClassName="max-w-[560px] text-[40px] sm:text-[56px] md:text-[64px] leading-[0.98] tracking-tightest md:mb-4 md:ml-4"
          >
            <DateBadge
              iso={event.start_at}
              className="absolute left-5 top-5 md:left-7 md:top-7"
            />
          </EventCover>

          <header
            className="enter flex flex-col gap-3"
            style={{ "--d": "80ms" } as React.CSSProperties}
          >
            <span className={`text-sm font-semibold ${typeAccent[event.type]}`}>
              {typeLabel(event.type)} · organised by SESC
            </span>
            <h1 className="text-[32px] font-extrabold leading-[1.04] tracking-[-0.04em] text-brand-ink md:text-[46px]">
              {event.title}
            </h1>
            {ended && (
              <span className="self-start rounded-full bg-muted px-3 py-1 text-[13px] font-semibold text-muted-foreground">
                This event has ended
              </span>
            )}
          </header>

          <dl
            className="enter grid grid-cols-2 gap-3"
            style={{ "--d": "140ms" } as React.CSSProperties}
          >
            {details.map((d) => (
              <div
                key={d.label}
                className="flex flex-col gap-1 rounded-2xl bg-surface p-4 md:p-[18px]"
              >
                <dt className="text-[13px] text-muted-foreground">{d.label}</dt>
                <dd className="tabular text-[15px] font-bold text-brand-ink md:text-base">
                  {d.value}
                </dd>
              </div>
            ))}
          </dl>

          <section
            className="enter flex flex-col gap-3"
            style={{ "--d": "200ms" } as React.CSSProperties}
          >
            <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-brand-ink">
              About
            </h2>
            <p className="whitespace-pre-line text-[17px] leading-[1.7] text-[#3B3F52]">
              {event.description}
            </p>
          </section>

          <section
            className="enter flex gap-3.5 rounded-[18px] p-[18px] text-[15px] leading-relaxed"
            style={
              {
                "--d": "240ms",
                backgroundColor: event.type === "virtual" ? "#E7F4F2" : isVisit ? "#FDF3E2" : "#EEF0F8",
                color: event.type === "virtual" ? "#0F766E" : isVisit ? "#8A4B0F" : "#253171",
              } as React.CSSProperties
            }
          >
            <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <b>How to join.</b>{" "}
              {event.type === "virtual" && event.meeting_url ? (
                <>
                  This is an online session. Join here:{" "}
                  <a
                    href={event.meeting_url}
                    target="_blank"
                    rel="noreferrer"
                    className="break-all font-semibold underline underline-offset-4"
                  >
                    {event.meeting_url}
                  </a>
                </>
              ) : event.type === "virtual" ? (
                "This is an online session. The joining link is shared with registered students."
              ) : isVisit ? (
                "Bring your physical NIC: it is checked at the company gate. Seats on the bus are limited to registered students."
              ) : (
                "Show the QR code from My tickets at the door. Please arrive a few minutes early."
              )}
            </div>
          </section>
        </article>

        <aside className="w-full lg:sticky lg:top-24 lg:flex-1">
          <div
            className="animate-pop rounded-3xl border border-line p-6 shadow-[0_20px_40px_-28px_rgba(17,19,34,.3)]"
            style={{ animationDelay: "120ms" }}
          >
            <div className="mb-5 flex items-baseline justify-between">
              <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-brand-ink">
                Register
              </h2>
              <span className="text-sm font-bold text-seat-ok">Free</span>
            </div>
            {ended ? (
              <p className="rounded-2xl bg-muted p-4 text-[15px] text-muted-foreground">
                Registration is closed because this event has ended.
              </p>
            ) : (
              <EventRegistrationSection
                eventType={event.type}
                slug={event.slug}
                isLoggedIn={Boolean(user)}
                initiallyRegistered={initiallyRegistered}
                hasSecurityData={hasSecurityData}
                studentName={studentName}
                studentId={studentId}
              />
            )}
          </div>
        </aside>
      </div>
      <SiteFooter />
    </main>
  );
}
