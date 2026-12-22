"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";

export type Event = {
  id: string;
  slug: string;
  title: string;
  type: "onsite" | "virtual" | "industry_visit";
  start_at: string;
  end_at: string;
  color_code: string | null;
  flyer_image_url: string | null;
  location: string | null;
  capacity: number | null;
  registrationCount: number;
};

type Category = "all" | "industry" | "campus";

const categoryOptions: { value: Category; label: string }[] = [
  { value: "all", label: "All" },
  { value: "industry", label: "Industry Visits" },
  { value: "campus", label: "Campus Events" },
];

function readCategory(value: string | null): Category {
  return value === "industry" || value === "campus" ? value : "all";
}

function formatDateRange(startIso: string, endIso: string) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();
  const dateFormatter = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timeFormatter = new Intl.DateTimeFormat("en", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (sameDay) {
    return `${dateFormatter.format(start)} · ${timeFormatter.format(start)} – ${timeFormatter.format(end)}`;
  }
  return `${dateFormatter.format(start)} – ${dateFormatter.format(end)}`;
}

function EventCard({ event }: { event: Event }) {
  const hasCapacity = event.capacity !== null;
  const capacity = event.capacity ?? 0;
  const remainingSeats = hasCapacity
    ? Math.max(capacity - event.registrationCount, 0)
    : null;
  const rawPercentage =
    capacity <= 0 ? 100 : (event.registrationCount / capacity) * 100;
  const isFull = hasCapacity && remainingSeats === 0;
  const percentage = isFull
    ? 100
    : Math.min(99, Math.max(0, Math.floor(rawPercentage)));

  return (
    <li>
      <Link
        href={`/events/${event.slug}`}
        className="group block overflow-hidden rounded-xl border bg-card transition-colors hover:bg-accent/30"
      >
        {event.flyer_image_url && (
          <div className="aspect-[16/9] w-full overflow-hidden bg-muted">
            <Image
              src={event.flyer_image_url}
              alt={event.title}
              width={960}
              height={540}
              unoptimized
              loading="lazy"
              className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.02]"
            />
          </div>
        )}
        <div className="p-4">
          <h3 className="text-lg font-semibold">{event.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatDateRange(event.start_at, event.end_at)}
          </p>
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {event.type === "virtual" ? "Online" : event.location || "Onsite"}
          </p>
          {hasCapacity && (
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span
                  className={
                    isFull
                      ? "font-semibold text-red-600 dark:text-red-400"
                      : "text-muted-foreground"
                  }
                >
                  {isFull
                    ? "Full"
                    : `${remainingSeats} ${remainingSeats === 1 ? "seat" : "seats"} remaining`}
                </span>
                <span className="font-medium text-muted-foreground">
                  {percentage}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={`${event.title} capacity`}
                aria-valuenow={percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 w-full overflow-hidden rounded-full bg-muted"
              >
                <div
                  className={`h-full rounded-full transition-all ${
                    isFull ? "bg-red-600" : "bg-primary"
                  }`}
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </Link>
    </li>
  );
}

function writeFiltersToUrl(pathname: string, query: string, category: Category) {
  const params = new URLSearchParams(window.location.search);
  const normalizedQuery = query;

  if (normalizedQuery) params.set("q", normalizedQuery);
  else params.delete("q");

  if (category === "all") params.delete("category");
  else params.set("category", category);

  const search = params.toString();
  window.history.replaceState(null, "", search ? `${pathname}?${search}` : pathname);
}

export function EventsExplorer({ events }: { events: Event[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const categoryFromUrl = readCategory(searchParams.get("category"));

  const normalizedQuery = query.trim().toLowerCase();
  const matchingEvents = events.filter((event) => {
    const matchesQuery = event.title.toLowerCase().includes(normalizedQuery);
    const matchesCategory =
      categoryFromUrl === "all" ||
      (categoryFromUrl === "industry" && event.type === "industry_visit") ||
      (categoryFromUrl === "campus" && event.type !== "industry_visit");

    return matchesQuery && matchesCategory;
  });

  const industryVisits = matchingEvents.filter(
    (event) => event.type === "industry_visit",
  );
  const campusEvents = matchingEvents.filter(
    (event) => event.type !== "industry_visit",
  );

  function updateQuery(value: string) {
    writeFiltersToUrl(pathname, value, categoryFromUrl);
  }

  function updateCategory(category: Category) {
    writeFiltersToUrl(pathname, query, category);
  }

  function clearFilters() {
    writeFiltersToUrl(pathname, "", "all");
  }

  return (
    <div className="flex flex-col gap-8 pb-10">
      <section
        aria-label="Search and filter events"
        className="flex flex-col gap-4 rounded-2xl border bg-card p-5 md:p-6"
      >
        <label
          htmlFor="event-search"
          className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground"
        >
          Search events
        </label>
        <input
          id="event-search"
          type="search"
          value={query}
          onChange={(event) => updateQuery(event.target.value)}
          placeholder="Search by event name..."
          className="h-12 w-full rounded-xl border bg-background px-4 text-sm outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring md:max-w-xl"
        />

        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Event category"
        >
          {categoryOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={categoryFromUrl === option.value}
              onClick={() => updateCategory(option.value)}
              className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                categoryFromUrl === option.value
                  ? "border-foreground bg-foreground text-background"
                  : "bg-background text-foreground hover:bg-accent"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>

      {events.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No events have been published yet. Please check back soon.
        </p>
      ) : matchingEvents.length === 0 ? (
        <div className="rounded-2xl border bg-card p-8 text-center">
          <p className="text-lg font-semibold">No events match your search.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try another name or clear your filters to see all events.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 inline-flex items-center rounded-md border bg-foreground px-4 py-2 text-sm font-semibold text-background transition-opacity hover:opacity-90"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-12">
          {industryVisits.length > 0 && (
            <section className="rounded-2xl border bg-card p-5 md:p-6">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Featured Category
                  </p>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight">
                    Industry Visits
                  </h2>
                </div>
                <span className="rounded-full border bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                  Limited Seats
                </span>
              </div>
              <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {industryVisits.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </ul>
            </section>
          )}

          {campusEvents.length > 0 && (
            <section className="rounded-2xl border bg-card p-5 md:p-6">
              <div className="mb-6">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Explore More
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight">
                  Campus Events
                </h2>
              </div>
              <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {campusEvents.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
