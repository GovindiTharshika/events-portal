import Link from "next/link";
import { notFound } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { EventForm } from "../../shared/EventForm";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function EditEventPage(props: PageProps) {
  const params = await props.params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("events")
    .select(
      "id, slug, title, description, type, location, meeting_url, start_at, end_at, capacity, status, flyer_image_url, color_code",
    )
    .eq("id", params.id)
    .single();

  if (error || !data) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <Link href="/admin/events" className="text-sm font-semibold text-muted-foreground hover:text-brand-ink">← Events</Link>
        <h1 className="text-[32px] font-extrabold tracking-[-0.04em] text-brand-ink md:text-[36px]">Edit event</h1>
        <p className="text-[15px] text-muted-foreground">Changes go live as soon as you save.</p>
      </div>
      <EventForm initialEvent={data} />
    </div>
  );
}

