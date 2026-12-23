import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { requireAdminOrVolunteer } from "@/lib/auth/require-role";
import { placeOf, timeOf } from "@/lib/event-display";

type VolunteerEventRow = {
  id: string;
  title: string;
  start_at: string;
  location: string | null;
};

function getTodayBounds() {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

export default async function VolunteerDashboard() {
  const { supabase } = await requireAdminOrVolunteer();
  const { startIso, endIso } = getTodayBounds();

  // Fetch only Published, Onsite events (no point showing virtual events to scanners)
  const { data: events, error } = await supabase
    .from("events")
    .select("id, title, start_at, location")
    .eq("status", "published")
    .eq("type", "onsite")
    .gte("start_at", startIso)
    .lte("start_at", endIso)
    .order("start_at", { ascending: true });

  if (error) {
    console.error("Error loading volunteer events", error);
  }

  const rows = (events ?? []) as VolunteerEventRow[];

  return (
    <>
      <div>
        <p className="eyebrow">Door check-in</p>
        <h1 className="t-xl">Today&apos;s events</h1>
        <p className="mt-4 max-w-[48ch] text-sm text-mut">
          Pick the event you&apos;re checking people into. Allow the camera
          when your phone asks.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="border-t border-hair pt-10">
          <p className="t-l">No on-campus events today</p>
          <p className="mt-3 text-sm text-mut">
            Events show up here on the day they run.
          </p>
        </div>
      ) : (
        <ul className="enter border-t border-hair">
          {rows.map((event, i) => {
            const [clock, meridiem] = timeOf(event.start_at).split(" ");
            return (
              <li key={event.id}>
                <Link
                  href={`/volunteer/events/${event.id}/scan`}
                  className="group relative isolate flex items-center gap-5 border-b border-hair py-5 before:absolute before:inset-y-0 before:-inset-x-4 before:-z-10 before:rounded-[10px] before:bg-soft before:opacity-0 before:transition-opacity hover:before:opacity-100"
                >
                  <span className="stamp tabular" aria-hidden="true">
                    <span className="stamp-h">Today</span>
                    <span className="stamp-n text-[17px]">{clock}</span>
                    <span className="stamp-s">{meridiem}</span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    {i === 0 && (
                      <span className="flex items-center gap-2 text-xs text-mut">
                        <span className="live-dot" aria-hidden="true" />
                        Next up
                      </span>
                    )}
                    <span className="text-[17px] leading-tight tracking-[-0.01em] md:text-lg">
                      {event.title}
                    </span>
                    <span className="truncate text-sm text-mut">
                      Starts {timeOf(event.start_at)} · {placeOf({ type: "onsite", location: event.location })}
                    </span>
                  </span>
                  <span className="btn-line h-9 shrink-0 px-3.5 text-[13px] group-hover:bg-ink group-hover:text-canvas">
                    Scan
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
