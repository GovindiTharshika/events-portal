import Link from "next/link";
import { notFound } from "next/navigation";

import QRScanner from "@/components/QRScanner";
import { requireAdmin } from "@/lib/auth/require-role";
import { BackLink } from "@/components/back-link";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function EventScanPage(props: PageProps) {
  const params = await props.params;
  const { supabase } = await requireAdmin();

  const { data: event, error } = await supabase
    .from("events")
    .select("id, title, type")
    .eq("id", params.id)
    .single();

  if (error || !event) {
    notFound();
  }

  return (
    <>
      <div>
        <BackLink href={`/admin/events/${event.id}/registrants`} label="Registrants" />
        <p className="eyebrow mt-6">Door scanner</p>
        <h1 className="t-xl balance max-w-[20em]">{event.title}</h1>
      </div>

      {event.type === "onsite" ? (
        <div className="grid grid-cols-12 items-start gap-x-5 gap-y-14">
          <div className="col-span-12 md:col-span-7 lg:col-span-6">
            <QRScanner eventId={event.id} />
          </div>
          <div className="col-span-12 md:col-span-5 lg:col-span-4 lg:col-start-8">
            <p className="eyebrow">At the door</p>
            <dl className="fl border-t border-hair">
              <div>
                <dt>Camera</dt>
                <dd>Allow the camera when the browser asks.</dd>
              </div>
              <div>
                <dt>Ticket</dt>
                <dd>Hold the student&apos;s ticket QR inside the square.</dd>
              </div>
              <div>
                <dt>Result</dt>
                <dd>
                  Green means checked in. Red shows why the ticket wasn&apos;t
                  accepted. Each ticket checks in once.
                </dd>
              </div>
            </dl>
            <Link
              href={`/admin/events/${event.id}/registrants`}
              className="lnk mt-6 inline-block"
            >
              See who&apos;s checked in
            </Link>
          </div>
        </div>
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
