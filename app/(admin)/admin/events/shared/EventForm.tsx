"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Flyer } from "@/components/event-card";
import { createClient } from "@/lib/supabase/client";
import {
  type EventCategory,
  type EventSummary,
  shortDate,
  timeOf,
} from "@/lib/event-display";
import { cn } from "@/lib/utils";
import { upsertEventOnServer } from "./actions";

type EventType = "onsite" | "virtual" | "industry_visit";
type EventStatus = "draft" | "published" | "archived";

type EditableEvent = {
  id: string;
  slug: string;
  title: string;
  description: string;
  type: EventType;
  category: EventCategory | null;
  location: string | null;
  meeting_url: string | null;
  start_at: string;
  end_at: string | null;
  capacity: number | null;
  status: EventStatus;
  flyer_image_url: string | null;
  color_code: string | null;
};

type EventFormProps = {
  initialEvent?: EditableEvent;
};

// Event times are entered and shown in Sri Lanka time (UTC+5:30, no daylight
// saving), whatever time zone the admin's computer or the server is in.
const SL_OFFSET = "+05:30";
const fieldFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** A stored timestamp as a datetime-local value, in Sri Lanka time. */
function toFieldValue(iso: string | null | undefined) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const p = Object.fromEntries(
    fieldFmt.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** A datetime-local value, read as Sri Lanka time, as an ISO timestamp. */
function fromFieldValue(value: string) {
  if (!value) return null;
  const withSeconds = value.length === 16 ? `${value}:00` : value;
  const date = new Date(`${withSeconds}${SL_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

const typeOptions: { value: EventType; label: string; hint: string }[] = [
  { value: "onsite", label: "On campus", hint: "QR check-in at the door" },
  { value: "virtual", label: "Online", hint: "Meeting link for attendees" },
  { value: "industry_visit", label: "Industry visit", hint: "Collects NIC and phone" },
];

const categoryOptions: {
  value: EventCategory | "";
  label: string;
  hint: string;
}[] = [
  { value: "", label: "None", hint: "Use the type label" },
  { value: "workshop", label: "Workshop", hint: "Hands-on session" },
  { value: "hackathon", label: "Hackathon", hint: "Build & compete" },
  { value: "career", label: "Career", hint: "Talks & prep" },
  { value: "industry_visit", label: "Industry visit", hint: "Company site visit" },
  { value: "online", label: "Online session", hint: "Virtual session" },
];

const statusOptions: { value: EventStatus; label: string; hint: string }[] = [
  { value: "draft", label: "Draft", hint: "Only admins can see it." },
  { value: "published", label: "Published", hint: "Students can see it and register." },
  { value: "archived", label: "Archived", hint: "Hidden from the portal. Registrations are kept." },
];

const swatches = ["#253171", "#DCEBFB", "#F6E7CF", "#DDF1E6", "#F8E1E7", "#1E2130"];

export function EventForm({ initialEvent }: EventFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState(initialEvent?.title ?? "");
  const [description, setDescription] = useState(
    initialEvent?.description ?? "",
  );
  const [type, setType] = useState<EventType>(initialEvent?.type ?? "onsite");
  const [category, setCategory] = useState<EventCategory | null>(
    initialEvent?.category ?? null,
  );
  const [location, setLocation] = useState(initialEvent?.location ?? "");
  const [meetingUrl, setMeetingUrl] = useState(initialEvent?.meeting_url ?? "");
  const [startAt, setStartAt] = useState(toFieldValue(initialEvent?.start_at));
  const [endAt, setEndAt] = useState(toFieldValue(initialEvent?.end_at));
  const [capacity, setCapacity] = useState(
    initialEvent?.capacity?.toString() ?? "",
  );
  const [status, setStatus] = useState<EventStatus>(
    initialEvent?.status ?? "draft",
  );
  const [colorCode, setColorCode] = useState(initialEvent?.color_code ?? "");
  const [flyerUrl, setFlyerUrl] = useState(initialEvent?.flyer_image_url ?? "");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      try {
        const slug =
          initialEvent?.slug ??
          title
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");

        const payload = {
          slug,
          title,
          description,
          type,
          category,
          location: type === "onsite" ? location || null : null,
          meeting_url: type === "virtual" ? meetingUrl || null : null,
          start_at: fromFieldValue(startAt),
          end_at: fromFieldValue(endAt),
          // Industry visits always need a seat count; other events only if one is set.
          capacity: capacity ? parseInt(capacity, 10) : null,
          status,
          flyer_image_url: flyerUrl || null,
          color_code: colorCode || null,
        };

        if (!payload.title || !payload.description || !payload.start_at) {
          setError("Title, description and start time are required.");
          return;
        }

        if (payload.end_at && payload.end_at < payload.start_at) {
          setError("The end time is before the start time.");
          return;
        }

        if (
          payload.capacity !== null &&
          (Number.isNaN(payload.capacity) || payload.capacity < 0)
        ) {
          setError("Capacity must be a whole number, or empty for no limit.");
          return;
        }

        // Enforce a seat limit for bus trips
        if (type === "industry_visit" && (payload.capacity ?? 0) <= 0) {
          setError(
            "A valid bus seat capacity is required for Industry Visits.",
          );
          return;
        }

        // 3. Save to Database
        const result = await upsertEventOnServer({
          ...payload,
          id: initialEvent?.id,
          start_at: payload.start_at,
        });

        if (!result.ok) {
          setError(result.error);
          return;
        }

        router.push("/admin/events");
        router.refresh();
      } catch (err) {
        console.error(err);
        setError("Something went wrong.");
      }
    });
  };

  const onFlyerChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = e.target.files?.[0];
    if (!file) return;

    const supabase = createClient();

    // Matches the event-flyers bucket limits (images only, up to 5 MB).
    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) {
      setError("Flyer must be a PNG, JPEG, WebP or GIF image.");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Flyer image must be 5 MB or smaller.");
      e.target.value = "";
      return;
    }
    setError(null);

    const fileExt = file.type.split("/")[1] === "jpeg" ? "jpg" : file.type.split("/")[1];
    const fileName = `${Date.now()}.${fileExt}`;
    const filePath = `events/${fileName}`;

    setUploading(true);
    setError(null);
    try {
      const { error: uploadError } = await supabase.storage
        .from("event-flyers")
        .upload(filePath, file);

      if (uploadError) {
        console.error(uploadError);
        setError("Failed to upload flyer image.");
        return;
      }

      const { data } = supabase.storage
        .from("event-flyers")
        .getPublicUrl(filePath);

      setFlyerUrl(data.publicUrl);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  // The preview uses the same flyer component as the portal, so admins see
  // exactly what students will see. It needs a start time to draw the date.
  const startIso = fromFieldValue(startAt);
  const preview: EventSummary | null = startIso
    ? {
        id: initialEvent?.id ?? "new-event",
        slug: initialEvent?.slug ?? "new-event",
        title: title.trim() || "Event title",
        type,
        category,
        start_at: startIso,
        end_at: fromFieldValue(endAt),
        location: type === "onsite" ? location || null : null,
        color_code: colorCode || null,
        flyer_image_url: flyerUrl || null,
      }
    : null;
  const statusHint = statusOptions.find((s) => s.value === status)?.hint;

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid grid-cols-12 items-start gap-x-5 gap-y-14"
    >
      <div className="col-span-12 flex flex-col gap-12 lg:col-span-7">
        <section className="border-t border-hair pt-6">
          <h2 className="eyebrow mb-2">Basics</h2>
          <div className="fld">
            <label htmlFor="ev-title">Title</label>
            <input
              id="ev-title"
              className="inp"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What's the event called?"
            />
          </div>
          <div className="fld">
            <label htmlFor="ev-desc">Description</label>
            <textarea
              id="ev-desc"
              className="inp"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What happens, who it's for, what to bring…"
            />
            <span className="text-xs text-faint">
              Leave a blank line between paragraphs. The first one is shown
              larger on the event page.
            </span>
          </div>
          <fieldset className="flex flex-col gap-2 py-3.5">
            <legend className="mb-2 text-xs text-mut">Type</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {typeOptions.map((opt) => (
                <label key={opt.value} className="opt">
                  <input
                    type="radio"
                    name="event-type"
                    value={opt.value}
                    checked={type === opt.value}
                    onChange={() => setType(opt.value)}
                    className="sr-only"
                  />
                  <span className="text-sm text-ink">{opt.label}</span>
                  <span className="text-xs text-mut">{opt.hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2 py-3.5">
            <legend className="mb-2 text-xs text-mut">
              Category <span className="text-faint">optional</span>
            </legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {categoryOptions.map((opt) => (
                <label key={opt.value || "none"} className="opt">
                  <input
                    type="radio"
                    name="event-category"
                    value={opt.value}
                    checked={(category ?? "") === opt.value}
                    onChange={() =>
                      setCategory(opt.value === "" ? null : opt.value)
                    }
                    className="sr-only"
                  />
                  <span className="text-sm text-ink">{opt.label}</span>
                  <span className="text-xs text-mut">{opt.hint}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>

        <section className="border-t border-hair pt-6">
          <h2 className="eyebrow mb-2">When and where</h2>
          <div className="grid gap-x-5 sm:grid-cols-2">
            <div className="fld">
              <label htmlFor="ev-start">Starts</label>
              <input
                id="ev-start"
                type="datetime-local"
                className="inp tabular"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
              />
            </div>
            <div className="fld">
              <label htmlFor="ev-end">
                Ends <span className="text-faint">optional</span>
              </label>
              <input
                id="ev-end"
                type="datetime-local"
                className="inp tabular"
                value={endAt}
                min={startAt || undefined}
                onChange={(e) => setEndAt(e.target.value)}
              />
            </div>
            {type !== "industry_visit" && (
              <div className="fld">
                <label htmlFor="ev-place">
                  {type === "onsite" ? "Venue" : "Meeting link"}
                </label>
                {type === "onsite" ? (
                  <input
                    id="ev-place"
                    className="inp"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Building and room"
                  />
                ) : (
                  <input
                    id="ev-place"
                    type="url"
                    className="inp"
                    value={meetingUrl}
                    onChange={(e) => setMeetingUrl(e.target.value)}
                    placeholder="https://…"
                  />
                )}
              </div>
            )}
            <div className="fld">
              <label htmlFor="ev-cap">
                {type === "industry_visit" ? "Bus seats" : "Capacity"}
                {type !== "industry_visit" && (
                  <span className="text-faint"> optional</span>
                )}
              </label>
              <input
                id="ev-cap"
                type="number"
                inputMode="numeric"
                className="inp tabular"
                min={type === "industry_visit" ? 1 : 0}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                placeholder={type === "industry_visit" ? "e.g. 40" : "No limit"}
                required={type === "industry_visit"}
              />
            </div>
          </div>
          <p className="mt-1 text-xs text-faint">Times are in Sri Lanka time.</p>
          {type === "industry_visit" && (
            <p className="mt-5 border-l-2 border-low pl-3 text-[13px] text-mut">
              Industry visits need a seat limit so the bus isn&apos;t overbooked.
              Students add their NIC and phone when they register.
            </p>
          )}
        </section>

        <section className="border-t border-hair pt-6">
          <h2 className="eyebrow mb-2">Flyer</h2>
          <div className="flex flex-col gap-2 py-3.5">
            <span className="text-xs text-mut">Flyer image</span>
            <label
              htmlFor="ev-flyer"
              className={cn(
                "flex min-h-[132px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-hair2 px-4 py-6 text-center transition-colors hover:border-edge",
                uploading && "pointer-events-none opacity-60",
              )}
            >
              {uploading ? (
                <span className="text-sm">Uploading…</span>
              ) : flyerUrl ? (
                <>
                  <span className="text-sm text-ink">Replace the flyer</span>
                  <span className="text-xs text-mut">
                    The preview on the right shows how it looks.
                  </span>
                </>
              ) : (
                <>
                  <span className="text-sm text-ink">Upload a flyer</span>
                  <span className="max-w-[42ch] text-xs text-mut">
                    4:5 works best. Without one, the portal draws a flyer from
                    the event details and the colour below.
                  </span>
                </>
              )}
            </label>
            <input
              id="ev-flyer"
              type="file"
              accept="image/*"
              onChange={onFlyerChange}
              className="sr-only"
            />
            {flyerUrl && !uploading && (
              <button
                type="button"
                onClick={() => setFlyerUrl("")}
                className="lnk self-start text-xs"
              >
                Remove flyer
              </button>
            )}
          </div>
          <div className="flex flex-col gap-3 py-3.5">
            <span className="text-xs text-mut">Colour for the drawn flyer</span>
            <div className="flex flex-wrap items-center gap-3">
              {swatches.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Use colour ${hex}`}
                  aria-pressed={colorCode.toLowerCase() === hex.toLowerCase()}
                  onClick={() => setColorCode(hex)}
                  className="swatch"
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                aria-label="Custom colour hex"
                value={colorCode}
                onChange={(e) => setColorCode(e.target.value)}
                placeholder="#253171"
                className="inp tabular h-[34px] w-28 text-sm"
              />
              {colorCode && (
                <button
                  type="button"
                  onClick={() => setColorCode("")}
                  className="text-xs text-mut transition-colors hover:text-ink"
                >
                  Use the default
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      <aside className="col-span-12 flex flex-col gap-10 md:col-span-8 lg:sticky lg:top-8 lg:col-span-4 lg:col-start-9">
        <div className="ev-card pt-5">
          <p className="eyebrow mb-4">Publish</p>
          <div className="seg flex w-full" role="group" aria-label="Status">
            {statusOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={status === opt.value}
                onClick={() => setStatus(opt.value)}
                className="flex-1"
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-mut">{statusHint}</p>
          {error && (
            <p role="alert" className="mt-5 border-l-2 border-full pl-3 text-sm text-full">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={isPending || uploading}
            className="btn-fill btn-block mt-6"
          >
            {isPending ? "Saving…" : initialEvent ? "Save changes" : "Create event"}
          </button>
        </div>

        <div>
          <p className="eyebrow mb-4">On the portal</p>
          <div className="fc max-w-[320px]">
            {preview ? (
              <Flyer event={preview} sizes="320px" />
            ) : (
              <span className="flyer-img grid place-items-center bg-soft p-6 text-center text-xs text-mut">
                Set a start time to preview the flyer.
              </span>
            )}
            <span className="fc-cap">
              <span className="fc-t">{title.trim() || "Event title"}</span>
              <span className="tabular shrink-0 whitespace-nowrap text-xs text-mut">
                {startIso ? `${shortDate(startIso)} · ${timeOf(startIso)}` : "Date"}
              </span>
            </span>
          </div>
        </div>
      </aside>
    </form>
  );
}
