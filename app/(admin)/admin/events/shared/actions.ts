"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { writeAdminAuditLog } from "@/app/utils/audit";
import { createClient } from "@/lib/supabase/server";

const httpsUrl = (message: string) =>
  z
    .string()
    .trim()
    .max(2048)
    .refine((value) => {
      try {
        return new URL(value).protocol === "https:";
      } catch {
        return false;
      }
    }, message);

// Flyers must come from this project's own Supabase storage bucket.
function isOwnFlyerUrl(value: string) {
  try {
    const url = new URL(value);
    const project = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return (
      url.protocol === "https:" &&
      url.host === project.host &&
      url.pathname.startsWith("/storage/v1/object/public/event-flyers/")
    );
  } catch {
    return false;
  }
}

const upsertEventSchema = z
  .object({
    id: z.string().uuid().optional(),
    slug: z
      .string()
      .min(1)
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may only use a-z, 0-9 and hyphens"),
    title: z.string().trim().min(1).max(200),
    description: z.string().min(1).max(20000),
    type: z.enum(["onsite", "virtual", "industry_visit"]),
    category: z
      .enum(["workshop", "hackathon", "career", "industry_visit", "online"])
      .nullable(),
    location: z.string().trim().max(300).nullable(),
    meeting_url: httpsUrl("Meeting link must be an https:// URL").nullable(),
    start_at: z.string().datetime(),
    end_at: z.string().datetime().nullable(),
    capacity: z.number().int().min(0).max(100000).nullable(),
    status: z.enum(["draft", "published", "archived"]),
    flyer_image_url: z
      .string()
      .refine(isOwnFlyerUrl, "Flyer must be uploaded through the event form")
      .nullable(),
    color_code: z
      .string()
      .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Colour must look like #4F46E5")
      .nullable(),
  })
  .refine(
    (event) =>
      !event.end_at || new Date(event.end_at) >= new Date(event.start_at),
    { message: "End time must be after the start time", path: ["end_at"] },
  );

// Meeting links live in public.event_meeting_links, which only admins and
// registered students can read. Only virtual events keep a link.
async function saveMeetingLink(
  supabase: Awaited<ReturnType<typeof createClient>>,
  eventId: string,
  meetingUrl: string | null,
) {
  const { error } = meetingUrl
    ? await supabase
        .from("event_meeting_links")
        .upsert(
          { event_id: eventId, meeting_url: meetingUrl },
          { onConflict: "event_id" },
        )
    : await supabase
        .from("event_meeting_links")
        .delete()
        .eq("event_id", eventId);

  if (error) {
    throw new Error(error.message);
  }
}

type UpsertEventInput = z.input<typeof upsertEventSchema>;

export async function upsertEventOnServer(input: UpsertEventInput) {
  const parsed = upsertEventSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid event details.",
    };
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Not authenticated");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();

  if (!profile?.is_admin) {
    throw new Error("Not authorized");
  }

  const payload = parsed.data;
  const meetingUrl =
    payload.type === "virtual" ? payload.meeting_url || null : null;

  if (payload.id) {
    const { data: existingEvent } = await supabase
      .from("events")
      .select("id, slug, title, status, type, category")
      .eq("id", payload.id)
      .single();

    const { error } = await supabase
      .from("events")
      .update({
        slug: payload.slug,
        title: payload.title,
        description: payload.description,
        type: payload.type,
        category: payload.category,
        location: payload.type === "onsite" ? payload.location : null,
        start_at: payload.start_at,
        end_at: payload.end_at,
        capacity: payload.capacity,
        status: payload.status,
        flyer_image_url: payload.flyer_image_url,
        color_code: payload.color_code,
      })
      .eq("id", payload.id);

    if (error) {
      throw new Error(error.message);
    }

    await saveMeetingLink(supabase, payload.id, meetingUrl);

    await writeAdminAuditLog({
      action: "EVENT_UPDATED",
      targetType: "event",
      targetId: payload.id,
      details: {
        before: existingEvent ?? null,
        after: {
          id: payload.id,
          slug: payload.slug,
          title: payload.title,
          status: payload.status,
          type: payload.type,
          category: payload.category,
        },
      },
    });

    revalidatePath("/admin/events");
    revalidatePath("/events");
    revalidatePath(`/events/${payload.slug}`);

    return { ok: true as const, id: payload.id };
  }

  const { data: created, error } = await supabase
    .from("events")
    .insert({
      slug: payload.slug,
      title: payload.title,
      description: payload.description,
      type: payload.type,
      category: payload.category,
      location: payload.type === "onsite" ? payload.location : null,
      start_at: payload.start_at,
      end_at: payload.end_at,
      capacity: payload.capacity,
      status: payload.status,
      flyer_image_url: payload.flyer_image_url,
      color_code: payload.color_code,
      created_by: user.id,
    })
    .select("id, slug")
    .single();

  if (error || !created) {
    throw new Error(error?.message ?? "Failed to create event");
  }

  await saveMeetingLink(supabase, created.id, meetingUrl);

  await writeAdminAuditLog({
    action: "EVENT_CREATED",
    targetType: "event",
    targetId: created.id,
    details: {
      slug: created.slug,
      title: payload.title,
      status: payload.status,
      type: payload.type,
      category: payload.category,
    },
  });

  revalidatePath("/admin/events");
  revalidatePath("/events");
  revalidatePath(`/events/${created.slug}`);

  return { ok: true as const, id: created.id };
}

export async function deleteEventOnServer(eventId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) throw new Error("Not authenticated");

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();

  if (!profile?.is_admin) throw new Error("Not authorized");

  const { data: existingEvent } = await supabase
    .from("events")
    .select("id, title")
    .eq("id", eventId)
    .single();

  const { error } = await supabase.from("events").delete().eq("id", eventId);

  if (error) throw new Error(error.message);

  await writeAdminAuditLog({
    action: "EVENT_DELETED",
    targetType: "event",
    targetId: eventId,
    details: {
      event_title: existingEvent?.title,
    }
  });

  revalidatePath("/admin/events");
}