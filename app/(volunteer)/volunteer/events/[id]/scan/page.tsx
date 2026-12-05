import Link from "next/link";
import { notFound } from "next/navigation";

import QRScanner from "@/components/QRScanner";
import { requireAdminOrVolunteer } from "@/lib/auth/require-role";
import { timeOf } from "@/lib/event-display";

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
    <div className="flex flex-col gap-5">
      <div className="enter flex flex-col gap-1.5">
        <Link href="/volunteer" className="text-sm font-semibold text-muted-foreground hover:text-brand-ink">
          ← Choose event
        </Link>
        <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.04em] text-brand-ink md:text-[32px]">
          {event.title}
        </h1>
        <p className="tabular text-[15px] text-muted-foreground">Starts {timeOf(event.start_at)}</p>
      </div>

      {event.type === "onsite" ? (
        <QRScanner eventId={event.id} />
      ) : (
        <div className="rounded-[20px] bg-white px-6 py-12 text-center text-[15px] text-muted-foreground">
          This event doesn&apos;t use the QR scanner.
        </div>
      )}
    </div>
  );
}
