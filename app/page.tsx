import Link from "next/link";

import {
  EventRow,
  EventTag,
  Flyer,
  FlyerCard,
  SeatCount,
} from "@/components/event-card";
import { GlanceRail } from "@/components/motion/glance-rail";
import { SplitTitle } from "@/components/motion/split-title";
import { SiteFooter } from "@/components/site-footer";
import { createClient } from "@/lib/supabase/server";
import {
  type EventSummary,
  dayKey,
  eventLabel,
  isLive,
  longDate,
  placeOf,
  shortDate,
  timeOf,
  timeRange,
  weekdayOf,
} from "@/lib/event-display";

type HomeEvent = EventSummary & { description: string | null };

const DAY = 24 * 60 * 60 * 1000;

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const today = new Date();
  const now = today.getTime();
  const nowIso = today.toISOString();

  const { data } = await supabase
    .from("events")
    .select(
      "id, slug, title, description, type, category, start_at, end_at, location, color_code, flyer_image_url, capacity",
    )
    .eq("status", "published")
    .or(`end_at.gte.${nowIso},start_at.gte.${nowIso}`)
    .order("start_at", { ascending: true })
    .limit(24);

  const events = (data ?? []) as HomeEvent[];

  if (events.some((event) => event.capacity != null)) {
    const { data: counts, error: countsError } = await supabase.rpc(
      "get_published_event_registration_counts",
    );

    if (countsError) {
      console.error("Error fetching registration counts", countsError);
    } else {
      const countsByEvent = new Map(
        ((counts ?? []) as {
          event_id: string;
          registered_count: number | string;
        }[]).map((row) => [
          row.event_id,
          Number(row.registered_count) || 0,
        ]),
      );

      for (const event of events) {
        const count = countsByEvent.get(event.id);
        if (count !== undefined) {
          event.registrationCount = count;
        }
      }
    }
  }

  let registeredIds = new Set<string>();
  if (user) {
    const { data: tickets } = await supabase
      .from("event_registrations")
      .select("event_id")
      .eq("user_id", user.id)
      .eq("status", "registered");
    registeredIds = new Set((tickets ?? []).map((t) => t.event_id as string));
  }

  const live = events.filter((e) => isLive(e, now));
  const notStarted = events.filter((e) => !isLive(e, now));
  const featured = notStarted[0] ?? live[0] ?? null;
  const others = notStarted.filter((e) => e !== featured);
  const alsoComing = others.slice(0, 4);

  // This week at a glance: the next seven days, grouped by day in Sri Lanka time.
  const week = Array.from({ length: 7 }, (_, i) => {
    const key = dayKey(new Date(now + i * DAY));
    return {
      key,
      label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : null,
      events: events.filter((e) => dayKey(e.start_at) === key),
    };
  }).filter((day) => day.events.length > 0);

  // Nothing this week: show the next few events instead.
  const glanceDays =
    week.length > 0
      ? week
      : Array.from(
          others.slice(0, 5).reduce((days, e) => {
            const key = dayKey(e.start_at);
            const day = days.get(key) ?? { key, label: null, events: [] };
            day.events.push(e);
            return days.set(key, day);
          }, new Map<string, { key: string; label: string | null; events: HomeEvent[] }>()),
        ).map(([, day]) => day);
  const glanceCount = glanceDays.reduce((n, d) => n + d.events.length, 0);

  return (
    <main className="flex flex-1 flex-col">
      <section className="wrap pt-10 md:pt-[52px]" aria-labelledby="hero-title">
        {live.length > 0 && (
          <Link
            href={`/events/${live[0].slug}`}
            className="enter mb-10 flex w-fit max-w-full items-center gap-2.5 text-xs"
          >
            <span className="live-dot" aria-hidden="true" />
            <span>Live now</span>
            <span className="truncate text-mut">
              {live[0].title} · {placeOf(live[0])}
            </span>
          </Link>
        )}

        {featured ? (
          <div className="grid grid-cols-12 items-end gap-x-5 gap-y-12">
            <div className="col-span-12 lg:col-span-7">
              <p className="eyebrow enter">
                {isLive(featured, now) ? "Happening now" : "Next up"} ·{" "}
                {eventLabel(featured)}
              </p>
              <SplitTitle
                as="h1"
                mode="intro"
                id="hero-title"
                className="t-2xl balance max-w-[9em]"
              >
                {featured.title}
              </SplitTitle>
              {featured.description && (
                <p
                  className="enter mt-[26px] line-clamp-3 max-w-[40ch] leading-[1.35] text-mut"
                  style={delay(200)}
                >
                  {featured.description}
                </p>
              )}
              <dl
                className="enter mt-9 flex flex-wrap gap-x-9 gap-y-3.5 border-t border-hair2 pt-[18px]"
                style={delay(260)}
              >
                <HeroFact label="Date">{shortDate(featured.start_at)}</HeroFact>
                <HeroFact label="Time">
                  <span className="tabular">
                    {timeRange(featured.start_at, featured.end_at)}
                  </span>
                </HeroFact>
                <HeroFact label="Venue">{placeOf(featured)}</HeroFact>
                {featured.capacity ? (
                  <HeroFact label="Seats">
                    {featured.registrationCount !== undefined ? (
                      <SeatCount event={featured} />
                    ) : (
                      <span className="tabular">{featured.capacity} seats</span>
                    )}
                  </HeroFact>
                ) : null}
              </dl>
              <div
                className="enter mt-8 flex flex-wrap items-center gap-x-6 gap-y-3.5"
                style={delay(320)}
              >
                {registeredIds.has(featured.id) ? (
                  <Link href="/my-events" className="btn-fill">
                    View your ticket
                  </Link>
                ) : (
                  <Link href={`/events/${featured.slug}#register`} className="btn-fill">
                    Register
                  </Link>
                )}
                <Link href={`/events/${featured.slug}`} className="lnk">
                  Event details
                </Link>
                <Link href="/events" className="lnk">
                  All events
                </Link>
              </div>
            </div>

            <Link
              href={`/events/${featured.slug}`}
              tabIndex={-1}
              aria-hidden="true"
              className="fbox enter col-span-12 w-full max-w-[420px] lg:col-start-9 lg:col-end-13 lg:max-w-none"
              style={delay(120)}
            >
              <span className="fbox-h">
                <span>{isLive(featured, now) ? "Live now" : "Next up"}</span>
                <span className="tabular">{shortDate(featured.start_at)}</span>
              </span>
              <span className="block p-2">
                <Flyer
                  event={featured}
                  priority
                  sizes="(min-width: 1024px) 30vw, 420px"
                  className="reveal-up"
                />
              </span>
            </Link>
          </div>
        ) : (
          <div className="pb-8">
            <p className="eyebrow">SESC Events</p>
            <h1 id="hero-title" className="t-2xl balance max-w-[9em]">
              No upcoming events yet
            </h1>
            <p className="mt-[26px] max-w-[40ch] leading-[1.35] text-mut">
              New workshops, talks and industry visits are posted here first.
              Check back soon.
            </p>
            <div className="mt-8">
              <Link href="/events?when=past" className="lnk">
                Browse past events
              </Link>
            </div>
          </div>
        )}

        {alsoComing.length > 0 && (
          <div className="mt-14 md:mt-16">
            <div className="mb-[18px] flex items-baseline justify-between gap-4 text-sm">
              <span>Also coming up</span>
              <Link href="/events" className="text-mut transition-colors hover:text-ink">
                {others.length} more · All events
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {alsoComing.map((event, i) => (
                <FlyerCard
                  key={event.id}
                  event={event}
                  className="enter"
                  style={delay(380 + i * 70)}
                />
              ))}
            </div>
          </div>
        )}
      </section>

      {glanceDays.length > 0 && (
        <section
          className="wrap grid grid-cols-12 gap-x-5 pt-[clamp(96px,10vw,160px)]"
          aria-labelledby="glance-title"
        >
          <div className="col-span-12 self-start lg:sticky lg:top-10 lg:col-span-5">
            <p className="eyebrow">{week.length > 0 ? "Next 7 days" : "Coming up"}</p>
            <SplitTitle
              id="glance-title"
              className="t-2xl balance max-w-[6.4em]"
            >
              {week.length > 0 ? "This week at a glance" : "Coming up at a glance"}
            </SplitTitle>
            <p className="mt-7 max-w-[30ch] text-sm text-mut">
              {glanceCount} {glanceCount === 1 ? "event" : "events"}
              {week.length > 0 ? " in the next seven days" : " on the calendar"}.
              Pick one to see the details and register.
            </p>
          </div>
          <GlanceRail className="glance col-span-12 mt-12 lg:col-start-7 lg:col-end-13 lg:mt-0">
            {glanceDays.map((day) => (
              <article key={day.key} className="gd">
                <span className="gd-rail" aria-hidden="true">
                  <span className="gd-fill" />
                </span>
                <span className="gd-dot" aria-hidden="true" />
                <div className="gd-head">
                  <p className="gd-lab">
                    <span className="gd-ico" aria-hidden="true">
                      <i />
                    </span>
                    <span>{day.label ?? weekdayOf(day.events[0].start_at)}</span>
                  </p>
                  <h3 className="t-l gd-date">{longDate(day.events[0].start_at)}</h3>
                </div>
                <ul className="gd-ev">
                  {day.events.map((event) => (
                    <li key={event.id}>
                      <Link href={`/events/${event.slug}`}>
                        <span className="gd-t">{event.title}</span>
                        <span className="text-sm text-mut">
                          <span className="tabular">{timeOf(event.start_at)}</span> ·{" "}
                          {placeOf(event)}
                        </span>
                      </Link>
                      {isLive(event, now) ? (
                        <span className="tag text-ink">
                          <span className="live-dot" aria-hidden="true" />
                          Live
                        </span>
                      ) : (
                        <EventTag
                          event={event}
                          registered={registeredIds.has(event.id)}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </GlanceRail>
        </section>
      )}

      {notStarted.length > 0 && (
        <section
          className="wrap pb-24 pt-[clamp(96px,10vw,160px)]"
          aria-labelledby="all-title"
        >
          <div className="mb-9 grid grid-cols-12 items-end gap-x-5 gap-y-6">
            <div className="col-span-12 md:col-span-7">
              <p className="eyebrow">Everything coming up</p>
              <SplitTitle id="all-title" className="t-2xl balance max-w-[6.4em]">
                All events
              </SplitTitle>
            </div>
            <div className="col-span-12 flex md:col-span-5 md:justify-end">
              <Link href="/events" className="btn-line">
                Search and filter
              </Link>
            </div>
          </div>
          <div className="border-t border-hair">
            {notStarted.slice(0, 6).map((event) => (
              <EventRow
                key={event.id}
                event={event}
                registered={registeredIds.has(event.id)}
              />
            ))}
          </div>
          {notStarted.length > 6 && (
            <div className="mt-8">
              <Link href="/events" className="lnk">
                See all {notStarted.length} upcoming events
              </Link>
            </div>
          )}
        </section>
      )}

      <div className="mt-auto pt-16">
        <SiteFooter />
        <p className="wrap -mt-6 pb-10 text-center text-xs text-mut">
          Proudly developed by the SESC Dev Team
        </p>
      </div>
    </main>
  );
}

function HeroFact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs text-mut">{label}</dt>
      <dd className="mt-1 text-sm font-normal">{children}</dd>
    </div>
  );
}
