import { notFound } from "next/navigation";

import { requireAdmin } from "@/lib/auth/require-role";
import { EventForm } from "../../shared/EventForm";
import { BackLink } from "@/components/back-link";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function EditEventPage(props: PageProps) {
  const params = await props.params;
  const { supabase } = await requireAdmin();

  const [{ data: event, error }, { data: link }] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, slug, title, description, type, category, location, start_at, end_at, capacity, status, flyer_image_url, color_code",
      )
      .eq("id", params.id)
      .single(),
    supabase
      .from("event_meeting_links")
      .select("meeting_url")
      .eq("event_id", params.id)
      .maybeSingle(),
  ]);

  if (error || !event) {
    notFound();
  }

  const data = { ...event, meeting_url: link?.meeting_url ?? null };

  return (
    <>
      <div>
        <BackLink href="/admin/events" label="All events" />
        <p className="eyebrow mt-6">Edit event</p>
        <h1 className="t-xl balance max-w-[20em]">{data.title}</h1>
        <p className="mt-4 text-sm text-mut">
          Changes go live as soon as you save.
        </p>
      </div>
      <EventForm initialEvent={data} />
    </>
  );
}
