"use client";

import { Search } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";

import { EventCard } from "@/components/event-card";
import { type EventSummary, isPast, monthKey } from "@/lib/event-display";
import { cn } from "@/lib/utils";

export type Event = EventSummary & { end_at: string };

type Category = "all" | "campus" | "online" | "industry";

const categoryOptions: { value: Category; label: string }[] = [
  { value: "all", label: "All" },
  { value: "campus", label: "Campus events" },
  { value: "online", label: "Online" },
  { value: "industry", label: "Industry visits" },
];

function readCategory(value: string | null): Category {
  return value === "industry" || value === "campus" || value === "online"
    ? value
    : "all";
}

function matchesCategory(event: Event, category: Category) {
  if (category === "all") return true;
  if (category === "industry") return event.type === "industry_visit";
  if (category === "online") return event.type === "virtual";
  return event.type === "onsite";
}

function writeFiltersToUrl(pathname: string, query: string, category: Category) {
  const params = new URLSearchParams(window.location.search);

  if (query) params.set("q", query);
  else params.delete("q");

  if (category === "all") params.delete("category");
  else params.set("category", category);

  const search = params.toString();
  window.history.replaceState(null, "", search ? `${pathname}?${search}` : pathname);
}

function groupByMonth(events: Event[]) {
  const groups: { month: string; events: Event[] }[] = [];
  for (const event of events) {
    const month = monthKey(event.start_at);
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.events.push(event);
    else groups.push({ month, events: [event] });
  }
  return groups;
}

export function EventsExplorer({
  events,
  registeredIds = [],
}: {
  events: Event[];
  registeredIds?: string[];
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const category = readCategory(searchParams.get("category"));
  const registered = new Set(registeredIds);

  const normalizedQuery = query.trim().toLowerCase();
  const matching = events.filter(
    (event) =>
      matchesCategory(event, category) &&
      (event.title.toLowerCase().includes(normalizedQuery) ||
        (event.location ?? "").toLowerCase().includes(normalizedQuery)),
  );
  const upcoming = matching.filter((event) => !isPast(event));
  const past = matching.filter((event) => isPast(event)).reverse();

  return (
    <div className="flex flex-col gap-12">
      <div className="enter flex flex-wrap items-center gap-3" style={{ "--d": "80ms" } as React.CSSProperties}>
        <label className="relative w-full sm:max-w-[440px] sm:flex-1">
          <span className="sr-only">Search events</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-[18px] top-1/2 h-5 w-5 -translate-y-1/2 text-subtle"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => writeFiltersToUrl(pathname, e.target.value, category)}
            placeholder="Search events or venues"
            className="h-[52px] w-full rounded-full border border-transparent bg-muted pl-[50px] pr-5 text-base text-brand-ink outline-none transition-[border-color,box-shadow] placeholder:text-subtle focus:border-brand focus:ring-4 focus:ring-brand-tint"
          />
        </label>
        <div
          role="group"
          aria-label="Event category"
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          {categoryOptions.map((option) => {
            const active = category === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => writeFiltersToUrl(pathname, query, option.value)}
                className={cn(
                  "press h-11 shrink-0 rounded-full border px-[18px] text-sm font-semibold transition-colors",
                  active
                    ? "border-brand-ink bg-brand-ink text-white"
                    : "border-input bg-white text-brand-ink hover:border-brand-ink",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {events.length === 0 ? (
        <EmptyState
          title="No events published yet"
          body="New workshops and visits appear here first. Check back soon."
        />
      ) : matching.length === 0 ? (
        <EmptyState
          title="No events found"
          body="Try another word, or switch the filter back to All."
          action={
            <button
              type="button"
              onClick={() => writeFiltersToUrl(pathname, "", "all")}
              className="press mt-5 h-11 rounded-full bg-brand-ink px-5 text-sm font-semibold text-white"
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <>
          {groupByMonth(upcoming).map((group) => (
            <section key={group.month} className="flex flex-col gap-5">
              <h2 className="flex items-baseline gap-3 text-[26px] font-extrabold tracking-[-0.03em] text-brand-ink">
                {group.month}
                <span className="tabular text-sm font-medium text-subtle">
                  {group.events.length}{" "}
                  {group.events.length === 1 ? "event" : "events"}
                </span>
              </h2>
              <ul className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
                {group.events.map((event, i) => (
                  <li key={event.id} className="flex">
                    <EventCard
                      event={event}
                      registered={registered.has(event.id)}
                      delay={120 + i * 60}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {upcoming.length === 0 && (
            <EmptyState
              title="Nothing upcoming right now"
              body="These are the past events that match. New ones are posted here first."
            />
          )}

          {past.length > 0 && (
            <section className="flex flex-col gap-5 border-t border-line pt-10">
              <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-brand-ink">
                Past events
              </h2>
              <ul className="grid gap-x-6 gap-y-9 opacity-80 sm:grid-cols-2 lg:grid-cols-4">
                {past.slice(0, 8).map((event) => (
                  <li key={event.id} className="flex">
                    <EventCard event={event} registered={registered.has(event.id)} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="animate-fade-in rounded-3xl bg-surface px-6 py-16 text-center">
      <p className="text-xl font-bold text-brand-ink">{title}</p>
      <p className="mt-1 text-[15px] text-muted-foreground">{body}</p>
      {action}
    </div>
  );
}
