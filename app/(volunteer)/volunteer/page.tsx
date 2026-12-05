import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { timeOf } from "@/lib/event-display";

type VolunteerEventRow = {
  id: string;
  title: string;
  start_at: string;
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
  const supabase = await createClient();
  const { startIso, endIso } = getTodayBounds();

  // Fetch only Published, Onsite events (no point showing virtual events to scanners)
  const { data: events, error } = await supabase
    .from("events")
    .select("id, title, start_at")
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
    <div className="flex flex-col gap-5">
      <div className="enter flex flex-col gap-1.5">
        <h1 className="text-[32px] font-extrabold leading-none tracking-[-0.045em] text-brand-ink md:text-[36px]">
          Choose event
        </h1>
        <p className="text-[15px] text-muted-foreground">
          Today&apos;s onsite events. Allow the camera when your phone asks.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {rows.map((event, i) => (
          <Link
            key={event.id}
            href={`/volunteer/events/${event.id}/scan`}
            className={`card-lift enter flex items-center gap-4 rounded-[20px] p-4 md:p-5 ${
              i === 0 ? "bg-brand text-white" : "border border-line bg-white text-brand-ink"
            }`}
            style={{ "--d": `${80 + i * 70}ms` } as React.CSSProperties}
          >
            <span
              className={`tabular flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-[14px] leading-tight ${
                i === 0 ? "bg-white text-brand-ink" : "bg-muted"
              }`}
            >
              <b className="text-lg">{timeOf(event.start_at).replace(/ (am|pm)$/, "")}</b>
              <span className="text-[11px] font-semibold uppercase">{timeOf(event.start_at).slice(-2)}</span>
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              {i === 0 && (
                <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#C9CEEA]">
                  <span className="h-2 w-2 animate-pulse-live rounded-full bg-brand-orange" /> Next up
                </span>
              )}
              <span className="truncate text-lg font-extrabold tracking-[-0.03em]">{event.title}</span>
            </span>
            <span
              className={`press shrink-0 rounded-full px-4 py-2.5 text-sm font-bold ${
                i === 0 ? "bg-white text-brand" : "bg-brand text-white"
              }`}
            >
              Scan
            </span>
          </Link>
        ))}

        {rows.length === 0 && (
          <div className="rounded-[20px] bg-white px-6 py-14 text-center">
            <p className="text-lg font-bold text-brand-ink">No onsite events today</p>
            <p className="mt-1 text-[15px] text-muted-foreground">Events show up here on the day they run.</p>
          </div>
        )}
      </div>
    </div>
  );
}
