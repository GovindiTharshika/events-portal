import Link from "next/link";
import { notFound } from "next/navigation";

import QRScanner from "@/components/QRScanner";
import { requireAdmin } from "@/lib/auth/require-role";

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
      <div className="enter flex flex-col gap-1.5">
        <Link href={`/admin/events/${event.id}/registrants`} className="text-sm font-semibold text-muted-foreground hover:text-brand-ink">
          ← Registrants
        </Link>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.04em] text-brand-ink md:text-[34px]">
          Door scanner · {event.title}
        </h1>
        <p className="text-[15px] text-muted-foreground">
          {event.type === "onsite"
            ? "Point the camera at a student's QR ticket. Each ticket checks in once."
            : "QR check-in is only used for onsite events."}
        </p>
      </div>

      {event.type === "onsite" ? (
        <div className="rounded-[24px] bg-white p-4 md:p-6">
          <QRScanner eventId={event.id} />
        </div>
      ) : (
        <div className="rounded-[20px] bg-white px-6 py-12 text-center text-[15px] text-muted-foreground">
          This event doesn&apos;t use the QR scanner.
        </div>
      )}
    </>
  );
}
