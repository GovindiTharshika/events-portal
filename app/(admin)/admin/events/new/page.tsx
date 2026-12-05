import Link from "next/link";
import { EventForm } from "../shared/EventForm";

export default function NewEventPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <Link href="/admin/events" className="text-sm font-semibold text-muted-foreground hover:text-brand-ink">← Events</Link>
        <h1 className="text-[32px] font-extrabold tracking-[-0.04em] text-brand-ink md:text-[36px]">New event</h1>
        <p className="text-[15px] text-muted-foreground">Fill in the basics, then publish when it is ready.</p>
      </div>
      <EventForm />
    </div>
  );
}

