import { requireAdmin } from "@/lib/auth/require-role";
import { EventForm } from "../shared/EventForm";
import { BackLink } from "@/components/back-link";

export default async function NewEventPage() {
  await requireAdmin();

  return (
    <>
      <div>
        <BackLink href="/admin/events" label="All events" />
        <p className="eyebrow mt-6">New event</p>
        <h1 className="t-xl">Create an event</h1>
        <p className="mt-4 text-sm text-mut">
          Fill in the basics, then publish when it&apos;s ready.
        </p>
      </div>
      <EventForm />
    </>
  );
}
