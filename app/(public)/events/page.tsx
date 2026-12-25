import { Suspense } from "react";

import { SiteFooter } from "@/components/site-footer";
import { SplitTitle } from "@/components/motion/split-title";
import { createClient } from "@/lib/supabase/server";
import { upcomingOnly } from "@/lib/event-display";
import { EventsExplorer, type Event } from "./EventsExplorer";
import { EventsListSkeleton } from "./loading";

async function getData() {
  const supabase = await createClient();

  const [{ data, error }, { data: auth }] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, slug, title, type, category, start_at, end_at, color_code, flyer_image_url, location, capacity",
      )
      .eq("status", "published")
      .order("start_at", { ascending: true }),
    supabase.auth.getUser(),
  ]);

  if (error) {
    console.error("Error fetching events", error);
  }

  let registeredIds: string[] = [];
  if (auth.user) {
    const { data: regs } = await supabase
      .from("event_registrations")
      .select("event_id")
      .eq("user_id", auth.user.id)
      .eq("status", "registered");
    registeredIds = (regs ?? []).map((r) => r.event_id as string);
  }

  const events = (data ?? []) as Event[];

  // Seat counts (aggregate only) for events that have a capacity.
  const registrationCounts = new Map<string, number>();
  if (events.some((event) => event.capacity != null)) {
    const { data: counts, error: countsError } = await supabase.rpc(
      "get_published_event_registration_counts",
    );

    if (countsError) {
      console.error("Error fetching registration counts", countsError);
    } else {
      for (const row of (counts ?? []) as {
        event_id: string;
        registered_count: number | string;
      }[]) {
        registrationCounts.set(row.event_id, Number(row.registered_count) || 0);
      }
    }
  }

  return {
    events: events.map((event) =>
      registrationCounts.has(event.id)
        ? { ...event, registrationCount: registrationCounts.get(event.id) }
        : event,
    ),
    registeredIds,
  };
}

export default async function EventsPage() {
  const { events, registeredIds } = await getData();
  const upcomingCount = upcomingOnly(events).length;

  return (
    <main className="flex flex-1 flex-col">
      <div className="wrap pb-24 pt-10 md:pt-[52px]">
        <header className="mb-10 grid grid-cols-12 items-end gap-x-5 gap-y-5 md:mb-12">
          <div className="col-span-12 md:col-span-8">
            <p className="eyebrow">SESC Events</p>
            <SplitTitle as="h1" mode="intro" className="t-2xl balance max-w-[8em]">
              Workshops, talks and industry visits
            </SplitTitle>
          </div>
          <p className="enter tabular col-span-12 text-sm text-mut md:col-span-4 md:text-right">
            <span className="text-ink">{upcomingCount}</span> upcoming
          </p>
        </header>

        <Suspense fallback={<EventsListSkeleton />}>
          <EventsExplorer events={events} registeredIds={registeredIds} />
        </Suspense>
      </div>
      <SiteFooter />
    </main>
  );
}
