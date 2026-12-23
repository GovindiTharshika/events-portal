import { notFound } from "next/navigation";

import QRScanner from "@/components/QRScanner";
import { requireAdminOrVolunteer } from "@/lib/auth/require-role";
import { timeOf } from "@/lib/event-display";
import { BackLink } from "@/components/back-link";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function VolunteerScanPage(props: PageProps) {
  const params = await props.params;
  const { supabase } = await requireAdminOrVolunteer();

  const { data: event, error } = await supabase
    .from("events")
    .select("id, title, type, start_at, status")
    .eq("id", params.id)
    .single();

  if (error || !event || event.status !== "published") {
    notFound();
  }

  return (
    <>
      <div>
        <BackLink href="/volunteer" label="Today's events" />
        <p className="eyebrow mt-6">
          Door scanner · <span className="tabular">starts {timeOf(event.start_at)}</span>
        </p>
        <h1 className="t-xl balance max-w-[20em]">{event.title}</h1>
      </div>

      {event.type === "onsite" ? (
        <QRScanner eventId={event.id} />
      ) : (
        <div className="border-t border-hair pt-10">
          <p className="t-l">No scanner for this event</p>
          <p className="mt-3 text-sm text-mut">
            QR check-in is only used for on-campus events.
          </p>
        </div>
      )}
    </>
  );
}
