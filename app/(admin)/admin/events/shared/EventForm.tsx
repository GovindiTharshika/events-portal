"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { upsertEventOnServer } from "./actions";
import { coverColors } from "@/lib/event-display";

type EditableEvent = {
  id: string;
  slug: string;
  title: string;
  description: string;
  type: "onsite" | "virtual" | "industry_visit";
  location: string | null;
  meeting_url: string | null;
  start_at: string;
  end_at: string | null;
  capacity: number | null;
  status: "draft" | "published" | "archived";
  flyer_image_url: string | null;
  color_code: string | null;
};

type EventFormProps = {
  initialEvent?: EditableEvent;
};

export function EventForm({ initialEvent }: EventFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState(initialEvent?.title ?? "");
  const [description, setDescription] = useState(
    initialEvent?.description ?? "",
  );
  const [type, setType] = useState<"onsite" | "virtual" | "industry_visit">(
    initialEvent?.type ?? "onsite",
  );
  const [location, setLocation] = useState(initialEvent?.location ?? "");
  const [meetingUrl, setMeetingUrl] = useState(initialEvent?.meeting_url ?? "");
  const [startAt, setStartAt] = useState(
    initialEvent?.start_at?.slice(0, 16) ?? "",
  );
  const [endAt, setEndAt] = useState(initialEvent?.end_at?.slice(0, 16) ?? "");
  const [capacity, setCapacity] = useState(
    initialEvent?.capacity?.toString() ?? "",
  );
  const [status, setStatus] = useState<"draft" | "published" | "archived">(
    initialEvent?.status ?? "draft",
  );
  const [colorCode, setColorCode] = useState(initialEvent?.color_code ?? "");
  const [flyerUrl, setFlyerUrl] = useState(initialEvent?.flyer_image_url ?? "");
  const [error, setError] = useState<string | null>(null);

  const supabase = createClient();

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
          type, // This tells the database what kind of event it is
          location: type === "onsite" ? location || null : null,
          meeting_url: type === "virtual" ? meetingUrl || null : null,
          start_at: startAt ? new Date(startAt).toISOString() : null,
          end_at: endAt ? new Date(endAt).toISOString() : null,

          // THE FIX: If it's a bus trip, convert to a number. Otherwise, it is null unless specified.
          capacity: capacity ? parseInt(capacity, 10) : null,

          status,
          flyer_image_url: flyerUrl || null,
          color_code: colorCode || null,
        };

        // 1. Basic Validation
        if (!payload.title || !payload.description || !payload.start_at) {
          setError("Title, description and start time are required.");
          return;
        }

        // 2. NEW SECURITY CHECK: Enforce capacity for bus trips
        if (type === "industry_visit" && (payload.capacity ?? 0) <= 0) {
          setError(
            "A valid bus seat capacity is required for Industry Visits.",
          );
          return;
        }

        // 3. Save to Database
        await upsertEventOnServer({
          ...payload,
          id: initialEvent?.id,

          // THE FIX: Explicitly cast it to a string to satisfy TypeScript
          start_at: payload.start_at as string,
        });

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

    const fileExt = file.name.split(".").pop();
    const fileName = `${Date.now()}.${fileExt}`;
    const filePath = `events/${fileName}`;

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
  };

  const typeOptions: { value: typeof type; label: string; hint: string }[] = [
    { value: "onsite", label: "Onsite", hint: "QR check-in at the door" },
    { value: "virtual", label: "Online", hint: "Meeting link for attendees" },
    { value: "industry_visit", label: "Industry visit", hint: "Collects NIC + phone" },
  ];
  const swatches = ["#253171", "#DCEBFB", "#F6E7CF", "#DDF1E6", "#F8E1E7", "#1E2130"];
  const preview = coverColors({ type, color_code: colorCode });
  const fieldLabel = "text-sm font-semibold text-brand-ink";
  const section = "flex flex-col gap-5 rounded-[24px] bg-white p-6 md:p-7";
  const sectionTitle = "text-[13px] font-bold uppercase tracking-[0.08em] text-subtle";

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-col gap-5 lg:flex-[1.6]">
        <section className={section}>
          <h3 className={sectionTitle}>Basics</h3>
          <div className="grid gap-2">
            <label htmlFor="ev-title" className={fieldLabel}>Title</label>
            <Input id="ev-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Event title" />
          </div>
          <div className="grid gap-2">
            <label htmlFor="ev-desc" className={fieldLabel}>Description</label>
            <textarea
              id="ev-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What happens, who it's for, what to bring…"
              className="min-h-[140px] w-full rounded-xl border border-input bg-background px-4 py-3 text-[15px] leading-relaxed outline-none transition-[border-color,box-shadow] placeholder:text-subtle focus:border-primary focus:ring-4 focus:ring-brand-tint"
            />
          </div>
          <fieldset className="grid gap-2">
            <legend className={`${fieldLabel} mb-2`}>Type</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {typeOptions.map((opt) => {
                const active = type === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`press flex cursor-pointer flex-col gap-0.5 rounded-xl border px-4 py-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
                      active ? "border-2 border-brand bg-brand-tint text-brand" : "border-input text-brand-ink hover:border-brand-ink"
                    }`}
                  >
                    <input
                      type="radio"
                      name="event-type"
                      value={opt.value}
                      checked={active}
                      onChange={() => setType(opt.value)}
                      className="sr-only"
                    />
                    <span className="text-[15px] font-bold">{opt.label}</span>
                    <span className="text-xs text-muted-foreground">{opt.hint}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        </section>

        <section className={section}>
          <h3 className={sectionTitle}>When &amp; where</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <label htmlFor="ev-start" className={fieldLabel}>Starts</label>
              <Input id="ev-start" type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <label htmlFor="ev-end" className={fieldLabel}>Ends</label>
              <Input id="ev-end" type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)} />
            </div>
            {type !== "industry_visit" && (
              <div className="grid gap-2">
                <label htmlFor="ev-place" className={fieldLabel}>
                  {type === "onsite" ? "Venue" : "Meeting URL"}
                </label>
                {type === "onsite" ? (
                  <Input id="ev-place" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Building / room" />
                ) : (
                  <Input id="ev-place" value={meetingUrl} onChange={(e) => setMeetingUrl(e.target.value)} placeholder="https://…" />
                )}
              </div>
            )}
            <div className="grid gap-2">
              <label htmlFor="ev-cap" className={fieldLabel}>
                {type === "industry_visit" ? "Bus seats" : "Capacity"}
                {type !== "industry_visit" && <span className="font-normal text-subtle"> optional</span>}
              </label>
              <Input
                id="ev-cap"
                type="number"
                min={type === "industry_visit" ? 1 : 0}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                placeholder={type === "industry_visit" ? "e.g. 40" : "Leave empty for no limit"}
                required={type === "industry_visit"}
              />
            </div>
          </div>
          {type === "industry_visit" && (
            <p className="rounded-xl bg-[#FDF3E2] px-4 py-3 text-sm text-[#8A4B0F]">
              Industry visits need a seat limit so the bus isn&apos;t overbooked. Students add their NIC and phone when they register.
            </p>
          )}
        </section>

        <section className={section}>
          <h3 className={sectionTitle}>Look</h3>
          <div className="grid gap-2">
            <label htmlFor="ev-flyer" className={fieldLabel}>Flyer image</label>
            <label
              htmlFor="ev-flyer"
              className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-[1.5px] border-dashed border-input px-4 py-6 text-center text-[15px] text-muted-foreground transition-colors hover:border-brand hover:bg-surface"
            >
              {flyerUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={flyerUrl} alt="Flyer preview" className="max-h-48 rounded-xl object-cover" />
              ) : (
                <>
                  <span>Drop an image or <b className="text-brand">browse</b></span>
                  <span className="text-xs text-subtle">Without a flyer, the event uses its cover colour.</span>
                </>
              )}
            </label>
            <input id="ev-flyer" type="file" accept="image/*" onChange={onFlyerChange} className="sr-only" />
          </div>
          <div className="grid gap-2">
            <span className={fieldLabel}>Cover colour</span>
            <div className="flex flex-wrap items-center gap-2.5">
              {swatches.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Use colour ${hex}`}
                  aria-pressed={colorCode.toLowerCase() === hex.toLowerCase()}
                  onClick={() => setColorCode(hex)}
                  className="press h-9 w-9 rounded-full border border-input"
                  style={{
                    backgroundColor: hex,
                    boxShadow: colorCode.toLowerCase() === hex.toLowerCase() ? "0 0 0 2px #fff, 0 0 0 4px #253171" : undefined,
                  }}
                />
              ))}
              <Input
                aria-label="Custom colour hex"
                value={colorCode}
                onChange={(e) => setColorCode(e.target.value)}
                placeholder="#253171"
                className="tabular h-10 w-32"
              />
            </div>
          </div>
        </section>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-6 lg:flex-1">
        <section className={section}>
          <h3 className={sectionTitle}>Publish</h3>
          <div className="grid gap-2">
            <label htmlFor="ev-status" className={fieldLabel}>Status</label>
            <select
              id="ev-status"
              className="h-12 w-full rounded-xl border border-input bg-background px-4 text-[15px] outline-none focus:border-primary focus:ring-4 focus:ring-brand-tint"
              value={status}
              onChange={(e) => setStatus(e.target.value as "draft" | "published" | "archived")}
            >
              <option value="draft">Draft (only admins see it)</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-[#FDECEC] px-3.5 py-2.5 text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" disabled={isPending} className="w-full">
            {isPending ? "Saving…" : initialEvent ? "Save changes" : "Create event"}
          </Button>
        </section>
        <section className="flex flex-col gap-3 rounded-[24px] bg-white p-4">
          <span className="px-1 text-[13px] font-semibold text-muted-foreground">Card preview</span>
          <div
            className="relative flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-[14px] p-4"
            style={{
              backgroundColor: preview.bg,
              color: preview.fg,
            }}
          >
            {flyerUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={flyerUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <span className="line-clamp-3 text-[22px] font-extrabold leading-[1.05] tracking-[-0.03em]">
                {title || "Event title"}
              </span>
            )}
          </div>
          <div className="flex flex-col gap-0.5 px-1 pb-1">
            <b className="text-[17px] text-brand-ink">{title || "Event title"}</b>
            <span className="text-sm text-muted-foreground">
              {typeOptions.find((t) => t.value === type)?.label}
              {type === "onsite" && location ? ` · ${location}` : ""}
            </span>
          </div>
        </section>
      </aside>
    </form>
  );
}
