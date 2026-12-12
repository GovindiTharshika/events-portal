import KioskPage from "@/components/KioskPage";
import { requireAdminOrVolunteer } from "@/lib/auth/require-role";

type KioskEvent = {
  id: string;
  title: string;
  start_at: string;
};

function getTodayBounds() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setHours(23, 59, 59, 999);

  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

export default async function KioskRoute() {
  const { supabase } = await requireAdminOrVolunteer();
  const { startIso, endIso } = getTodayBounds();

  const { data: events, error } = await supabase
    .from("events")
    .select("id, title, start_at")
    .eq("status", "published")
    .eq("type", "onsite")
    .gte("start_at", startIso)
    .lte("start_at", endIso)
    .order("start_at", { ascending: true });

  if (error) {
    console.error("Error loading kiosk events", error);
  }

  return (
    <KioskPage
      events={(events ?? []) as KioskEvent[]}
      loadError={Boolean(error)}
    />
  );
}
