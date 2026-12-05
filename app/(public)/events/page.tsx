import { Suspense } from "react";

import { SiteFooter } from "@/components/site-footer";
import { createClient } from "@/lib/supabase/server";
import { upcomingOnly } from "@/lib/event-display";
import { EventsExplorer, type Event } from "./EventsExplorer";
import { EventsGridSkeleton } from "./loading";

async function getData() {
  const supabase = await createClient();

  const [{ data, error }, { data: auth }] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, slug, title, type, start_at, end_at, color_code, flyer_image_url, location",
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

  return { events: (data ?? []) as Event[], registeredIds };
}

export default async function EventsPage() {
  const { events, registeredIds } = await getData();
  const upcomingCount = upcomingOnly(events).length;

  return (
    <main className="flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pb-20 pt-8 md:px-6 md:pt-14">
        <header className="enter flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-[44px] font-extrabold leading-none tracking-tightest text-brand-ink md:text-[60px]">
            Events
          </h1>
          <p className="tabular text-[15px] text-muted-foreground">
            <b className="text-brand-ink">{upcomingCount}</b> upcoming
          </p>
        </header>

        <Suspense fallback={<EventsGridSkeleton />}>
          <EventsExplorer events={events} registeredIds={registeredIds} />
        </Suspense>
      </div>
      <SiteFooter />
    </main>
  );
}
