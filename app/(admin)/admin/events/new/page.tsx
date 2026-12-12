import { EventForm } from "../shared/EventForm";
import { BackLink } from "@/components/back-link";

export default function NewEventPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <BackLink href="/admin/events" label="All events" />
        <h1 className="text-[32px] font-extrabold tracking-[-0.04em] text-brand-ink md:text-[36px]">New event</h1>
        <p className="text-[15px] text-muted-foreground">Fill in the basics, then publish when it is ready.</p>
      </div>
      <EventForm />
    </div>
  );
}

