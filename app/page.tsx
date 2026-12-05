import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";

import {
  DateBadge,
  EventCard,
  EventCover,
  SectionHeading,
} from "@/components/event-card";
import { SiteFooter } from "@/components/site-footer";
import { createClient } from "@/lib/supabase/server";
import {
  type EventSummary,
  longDate,
  placeOf,
  timeOf,
  timeRange,
  typeLabel,
  weekdayOf,
} from "@/lib/event-display";

type HomeEvent = EventSummary & { description: string | null };

type TicketRow = {
  id: string;
  events: Pick<EventSummary, "slug" | "title" | "start_at" | "type"> | null;
};

const categories = [
  { href: "/events", label: "All" },
  { href: "/events?category=campus", label: "Campus events" },
  { href: "/events?category=online", label: "Online" },
  { href: "/events?category=industry", label: "Industry visits" },
];

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const nowIso = new Date().toISOString();

  const { data } = await supabase
    .from("events")
    .select(
      "id, slug, title, description, type, start_at, end_at, location, color_code, flyer_image_url",
    )
    .eq("status", "published")
    .gte("start_at", nowIso)
    .order("start_at", { ascending: true })
    .limit(9);

  const events = (data ?? []) as HomeEvent[];

  let registeredIds = new Set<string>();
  let nextTicket: TicketRow["events"] = null;

  if (user) {
    const { data: tickets } = (await supabase
      .from("event_registrations")
      .select("id, event_id, events ( slug, title, start_at, type )")
      .eq("user_id", user.id)
      .eq("status", "registered")) as {
      data: (TicketRow & { event_id: string })[] | null;
    };

    registeredIds = new Set((tickets ?? []).map((t) => t.event_id));
    nextTicket =
      (tickets ?? [])
        .map((t) => t.events)
        .filter(
          (e): e is NonNullable<TicketRow["events"]> =>
            Boolean(e) && e!.start_at >= nowIso,
        )
        .sort((a, b) => a.start_at.localeCompare(b.start_at))[0] ?? null;
  }

  const [featured, ...rest] = events;

  return (
    <main className="flex flex-1 flex-col">
      <section className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pb-9 pt-8 md:px-6 md:pt-14">
        {nextTicket && (
          <Link
            href="/my-events"
            className="enter inline-flex max-w-full items-center gap-3 self-start rounded-full bg-muted py-1.5 pl-3.5 pr-1.5 text-sm text-[#3B3F52]"
          >
            <span className="h-2 w-2 shrink-0 animate-pulse-live rounded-full bg-brand-orange" />
            <span className="truncate">
              Your next ticket:{" "}
              <b className="text-brand-ink">{nextTicket.title}</b> ·{" "}
              {weekdayOf(nextTicket.start_at)} {timeOf(nextTicket.start_at)}
            </span>
            <span className="shrink-0 rounded-full bg-white px-3 py-1 font-semibold text-brand-ink">
              Open
            </span>
          </Link>
        )}

        <h1
          className="enter text-[44px] font-extrabold leading-none tracking-tightest text-brand-ink sm:text-6xl lg:text-[76px]"
          style={{ "--d": "70ms" } as React.CSSProperties}
        >
          What&apos;s on at <span className="text-brand">SESC</span>
        </h1>

        <div
          className="enter flex flex-wrap items-center gap-3"
          style={{ "--d": "140ms" } as React.CSSProperties}
        >
          <form
            action="/events"
            className="relative w-full sm:max-w-[520px] sm:flex-1"
            role="search"
          >
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-[18px] top-1/2 h-5 w-5 -translate-y-1/2 text-subtle"
            />
            <input
              type="search"
              name="q"
              aria-label="Search events"
              placeholder="Search events"
              className="h-[52px] w-full rounded-full border border-transparent bg-muted pl-[50px] pr-5 text-base text-brand-ink outline-none transition-[border-color,box-shadow] placeholder:text-subtle focus:border-brand focus:ring-4 focus:ring-brand-tint"
            />
          </form>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {categories.map((c, i) => (
              <Link
                key={c.href}
                href={c.href}
                className={
                  i === 0
                    ? "press inline-flex h-11 shrink-0 items-center rounded-full bg-brand-ink px-[18px] text-sm font-semibold text-white"
                    : "press inline-flex h-11 shrink-0 items-center rounded-full border border-input bg-white px-[18px] text-sm font-semibold text-brand-ink hover:border-brand-ink"
                }
              >
                {c.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {featured ? (
        <section className="mx-auto w-full max-w-[1200px] px-4 md:px-6">
          <Link
            href={`/events/${featured.slug}`}
            className="card-lift enter flex flex-col overflow-hidden rounded-3xl border border-line bg-white md:flex-row"
            style={{ "--d": "200ms" } as React.CSSProperties}
          >
            <EventCover
              event={featured}
              priority
              fit="contain"
              sizes="(min-width: 768px) 55vw, 100vw"
              className="min-h-[220px] md:min-h-[400px] md:flex-[1.25]"
              titleClassName="max-w-[620px] text-[36px] sm:text-[44px] md:text-[60px] leading-[0.98] tracking-tightest md:mb-3 md:ml-3"
            >
              <DateBadge
                iso={featured.start_at}
                className="absolute left-5 top-5 md:left-7 md:top-7"
              />
            </EventCover>
            <div className="flex flex-col gap-5 p-6 md:flex-1 md:p-9">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <span className="h-2 w-2 animate-pulse-live rounded-full bg-brand-orange" />
                Next up · {typeLabel(featured.type)}
              </span>
              <h2 className="text-[28px] font-extrabold leading-[1.05] tracking-[-0.04em] text-brand-ink md:text-[36px]">
                {featured.title}
              </h2>
              {featured.description && (
                <p className="line-clamp-3 text-base leading-relaxed text-muted-foreground">
                  {featured.description}
                </p>
              )}
              <dl className="flex flex-col border-t border-line text-[15px]">
                <div className="flex justify-between gap-4 border-b border-line py-3">
                  <dt className="text-muted-foreground">When</dt>
                  <dd className="tabular text-right font-bold text-brand-ink">
                    {longDate(featured.start_at)} ·{" "}
                    {timeRange(featured.start_at, featured.end_at)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-line py-3">
                  <dt className="text-muted-foreground">Where</dt>
                  <dd className="text-right font-bold text-brand-ink">
                    {placeOf(featured)}
                  </dd>
                </div>
              </dl>
              <div className="mt-auto flex flex-wrap gap-2.5">
                {registeredIds.has(featured.id) ? (
                  <span className="inline-flex h-12 items-center rounded-full bg-[#E9F5EC] px-6 text-[15px] font-bold text-seat-ok">
                    You&apos;re registered
                  </span>
                ) : (
                  <span className="press inline-flex h-12 items-center rounded-full bg-brand px-7 text-[15px] font-bold text-white">
                    Register
                  </span>
                )}
                <span className="press inline-flex h-12 items-center gap-2 rounded-full border border-input px-6 text-[15px] font-semibold text-brand-ink">
                  Details <ArrowRight className="h-4 w-4" />
                </span>
              </div>
            </div>
          </Link>
        </section>
      ) : (
        <section className="mx-auto w-full max-w-[1200px] px-4 md:px-6">
          <div className="rounded-3xl bg-surface px-6 py-16 text-center">
            <p className="text-xl font-bold text-brand-ink">
              No upcoming events yet
            </p>
            <p className="mt-1 text-muted-foreground">
              New workshops and visits are posted here first. Check back soon.
            </p>
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-14 md:px-6 md:pt-16">
          <SectionHeading
            title="Upcoming"
            count={events.length}
            action={
              <Link
                href="/events"
                className="text-[15px] font-semibold text-brand hover:underline"
              >
                See all
              </Link>
            }
          />
          <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
            {rest.map((event, i) => (
              <EventCard
                key={event.id}
                event={event}
                registered={registeredIds.has(event.id)}
                delay={260 + i * 60}
              />
            ))}
          </div>
        </section>
      )}

      <div className={rest.length > 0 ? "mt-auto" : "mt-auto pt-16"}>
        <SiteFooter />
      </div>
    </main>
  );
}
