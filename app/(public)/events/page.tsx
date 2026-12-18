import { Suspense } from "react";

import { createClient } from "@/lib/supabase/server";
import { EventsExplorer, type Event } from "./EventsExplorer";

async function getPublishedEvents(): Promise<Event[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("events")
    .select(
      "id, slug, title, type, start_at, end_at, color_code, flyer_image_url, location, capacity",
    )
    .eq("status", "published")
    .order("start_at", { ascending: true });

  if (error) {
    console.error("Error fetching events", error);
    return [];
  }

  const events = data ?? [];
  const eventIdsWithCapacity = events
    .filter((event) => event.capacity !== null)
    .map((event) => event.id);

  const registrationCounts = new Map<string, number>();

  if (eventIdsWithCapacity.length > 0) {
    const { data: registrations, error: registrationsError } = await supabase
      .from("event_registrations")
      .select("event_id")
      .in("event_id", eventIdsWithCapacity)
      .eq("status", "registered");

    if (registrationsError) {
      console.error("Error fetching registration counts", registrationsError);
    } else {
      for (const row of registrations ?? []) {
        registrationCounts.set(
          row.event_id,
          (registrationCounts.get(row.event_id) ?? 0) + 1,
        );
      }
    }
  }

  return events.map((event) => ({
    ...event,
    registrationCount: registrationCounts.get(event.id) ?? 0,
  }));
}

export default async function EventsPage() {
  const events = await getPublishedEvents();

  return (
    <main className="min-h-screen w-full bg-[radial-gradient(80%_50%_at_10%_0%,#fef3c7,transparent),radial-gradient(70%_45%_at_90%_20%,#dbeafe,transparent)]">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 py-10 md:gap-14 md:py-14">
        <header className="relative overflow-hidden rounded-3xl border bg-card/95 p-6 shadow-sm md:p-10">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amber-300/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-8 left-8 h-32 w-32 rounded-full bg-blue-300/30 blur-3xl" />
          <div className="relative flex flex-col gap-4">
            <p className="inline-flex w-fit rounded-full border bg-background/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              SESC Software Engineering Community
            </p>
            <h1 className="max-w-3xl text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">
              Find Your Next SESC Event
            </h1>
            <p className="max-w-2xl text-base text-muted-foreground md:text-lg">
              Discover workshops, campus events, and industry visits. Search by
              name or choose a category to find the right event for you.
            </p>
          </div>
        </header>

        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">Loading events...</p>
          }
        >
          <EventsExplorer events={events} />
        </Suspense>
      </div>
    </main>
  );
}
