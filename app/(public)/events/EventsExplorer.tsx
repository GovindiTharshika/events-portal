"use client";

import { Search } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";

import { EventRow } from "@/components/event-card";
import { type EventSummary, isPast, monthKey } from "@/lib/event-display";

export type Event = EventSummary & { end_at: string };

type Category =
  | "all"
  | "workshop"
  | "online"
  | "industry"
  | "hackathon"
  | "career";
type When = "upcoming" | "past";

const categoryOptions: { value: Category; label: string }[] = [
  { value: "all", label: "All" },
  { value: "workshop", label: "Workshops" },
  { value: "online", label: "Online" },
  { value: "industry", label: "Industry visits" },
  { value: "hackathon", label: "Hackathons" },
  { value: "career", label: "Career" },
];

function readCategory(value: string | null): Category {
  return value === "workshop" ||
    value === "online" ||
    value === "industry" ||
    value === "hackathon" ||
    value === "career"
    ? value
    : "all";
}

function matchesCategory(event: Event, category: Category) {
  if (category === "all") return true;
  if (category === "online") {
    return event.type === "virtual" || event.category === "online";
  }
  if (category === "industry") {
    return event.type === "industry_visit" || event.category === "industry_visit";
  }
  return event.category === category;
}

function writeFiltersToUrl(
  pathname: string,
  filters: { q: string; category: Category; when: When },
) {
  const params = new URLSearchParams(window.location.search);

  if (filters.q) params.set("q", filters.q);
  else params.delete("q");

  if (filters.category === "all") params.delete("category");
  else params.set("category", filters.category);

  if (filters.when === "past") params.set("when", "past");
  else params.delete("when");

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
  const when: When = searchParams.get("when") === "past" ? "past" : "upcoming";
  const registered = new Set(registeredIds);
  const filters = { q: query, category, when };

  const normalizedQuery = query.trim().toLowerCase();
  const matching = events.filter(
    (event) =>
      matchesCategory(event, category) &&
      (event.title.toLowerCase().includes(normalizedQuery) ||
        (event.location ?? "").toLowerCase().includes(normalizedQuery)),
  );
  const upcoming = matching.filter((event) => !isPast(event));
  const past = matching.filter((event) => isPast(event)).reverse();
  const shown = when === "past" ? past : upcoming;

  return (
    <div className="flex flex-col">
      <div
        className="enter flex flex-col gap-4 border-b border-hair pb-5 lg:flex-row lg:items-center"
        style={{ "--d": "80ms" } as React.CSSProperties}
      >
        <div
          role="group"
          aria-label="Event category"
          className="no-scrollbar -mx-[var(--pad)] flex gap-2 overflow-x-auto px-[var(--pad)] lg:mx-0 lg:px-0"
        >
          {categoryOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={category === option.value}
              onClick={() =>
                writeFiltersToUrl(pathname, { ...filters, category: option.value })
              }
              className="fbtn"
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 lg:ml-auto">
          <label className="relative min-w-0 flex-1 lg:w-[300px] lg:flex-none">
            <span className="sr-only">Search events</span>
            <Search
              aria-hidden="true"
              strokeWidth={1.5}
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint"
            />
            <input
              type="search"
              value={query}
              onChange={(e) =>
                writeFiltersToUrl(pathname, { ...filters, q: e.target.value })
              }
              placeholder="Search events or venues"
              className="inp h-[34px] pl-10 text-sm"
            />
          </label>
          <div className="seg shrink-0" role="group" aria-label="When">
            <button
              type="button"
              aria-pressed={when === "upcoming"}
              onClick={() => writeFiltersToUrl(pathname, { ...filters, when: "upcoming" })}
            >
              Upcoming
            </button>
            <button
              type="button"
              aria-pressed={when === "past"}
              onClick={() => writeFiltersToUrl(pathname, { ...filters, when: "past" })}
            >
              Past
            </button>
          </div>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {shown.length} {when} {shown.length === 1 ? "event" : "events"}
      </p>

      {events.length === 0 ? (
        <EmptyState
          title="No events published yet"
          body="New workshops and visits appear here first. Check back soon."
        />
      ) : shown.length === 0 ? (
        <EmptyState
          title={
            matching.length === 0
              ? "No events found"
              : when === "past"
                ? "No past events match"
                : "Nothing upcoming matches"
          }
          body={
            matching.length === 0
              ? "Try another word, or switch the filter back to All."
              : when === "past"
                ? "Switch to Upcoming to see what's next."
                : "Switch to Past to see events that already happened."
          }
          action={
            <button
              type="button"
              onClick={() =>
                writeFiltersToUrl(pathname, { q: "", category: "all", when })
              }
              className="btn-line mt-6"
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="pt-9">
          {groupByMonth(shown).map((group) => (
            <section key={group.month} aria-label={group.month}>
              <h2 className="month flex justify-between">
                <span>{group.month}</span>
                <span className="tabular">
                  {group.events.length}{" "}
                  {group.events.length === 1 ? "event" : "events"}
                </span>
              </h2>
              <ul>
                {group.events.map((event, i) => (
                  <li
                    key={event.id}
                    className="enter"
                    style={{ "--d": `${Math.min(i, 8) * 40}ms` } as React.CSSProperties}
                  >
                    <EventRow
                      event={event}
                      registered={registered.has(event.id)}
                      past={when === "past"}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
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
    <div className="animate-fade-in py-20">
      <p className="t-l">{title}</p>
      <p className="mt-2 text-sm text-mut">{body}</p>
      {action}
    </div>
  );
}
