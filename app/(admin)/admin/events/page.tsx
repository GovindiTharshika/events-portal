import { Suspense } from "react";

import { AdminListSkeleton } from "@/components/admin/admin-list-skeleton";
import { requireAdmin } from "@/lib/auth/require-role";
import type { EventSummary } from "@/lib/event-display";
import { type AdminEvent, type EventStatus, AdminEventsOverview } from "./AdminEventsOverview";

type EventQueryRow = EventSummary & {
  status: EventStatus;
  capacity: number | null;
  event_registrations: { id: string; status: string }[] | null;
};

// The heading renders instantly; the role check and data load stream in
// behind a Suspense boundary (required with Cache Components in Next.js 16).
export default function AdminEventsPage() {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="t-xl">Events</h1>
        </div>
        <p className="max-w-[40ch] text-sm text-mut">
          Create events, follow registrations and check people in at the door.
        </p>
      </div>

      <Suspense fallback={<AdminListSkeleton />}>
        <AdminEventsContent />
      </Suspense>
    </>
  );
}

async function AdminEventsContent() {
  const { supabase } = await requireAdmin();

  const [{ data, error }, { count: userCount, error: userCountError }] =
    await Promise.all([
      supabase
        .from("events")
        .select(
          "id, slug, title, type, category, start_at, end_at, location, status, capacity, color_code, flyer_image_url, event_registrations ( id, status )",
        )
        .order("start_at", { ascending: false }),
      supabase.from("profiles").select("*", { count: "exact", head: true }),
    ]);

  if (error) {
    console.error("Error loading events for admin", error);
  }
  if (userCountError) {
    console.error("Error loading user count for admin", userCountError);
  }

  const now = new Date().getTime();
  const rows: AdminEvent[] = ((data ?? []) as EventQueryRow[]).map(
    ({ event_registrations, ...event }) => ({
      ...event,
      registrations: (event_registrations ?? []).filter(
        (r) => r.status === "registered",
      ).length,
      ended: new Date(event.end_at ?? event.start_at).getTime() < now,
    }),
  );

  return (
    <AdminEventsOverview
      rows={rows}
      userCount={userCountError ? null : (userCount ?? null)}
    />
  );
}
