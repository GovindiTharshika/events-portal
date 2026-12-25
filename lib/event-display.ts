// Shared formatting for event dates, labels and cover colours.
// All times are shown in Sri Lanka time so server and browser render the same text.

export type EventType = "onsite" | "virtual" | "industry_visit";

export const EVENT_CATEGORIES = [
  "workshop",
  "hackathon",
  "career",
  "industry_visit",
  "online",
] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export type EventSummary = {
  id: string;
  slug: string;
  title: string;
  type: EventType;
  category?: EventCategory | null;
  start_at: string;
  end_at: string | null;
  location: string | null;
  color_code: string | null;
  flyer_image_url: string | null;
  capacity?: number | null;
  /** Active registrations, from get_published_event_registration_counts. */
  registrationCount?: number;
};

/**
 * Seats left for events with a capacity and a known registration count,
 * or null when the event has no limit or the count is unavailable.
 */
export function seatsLeft(event: EventSummary): number | null {
  if (event.capacity == null || event.registrationCount == null) return null;
  return Math.max(event.capacity - event.registrationCount, 0);
}

const TZ = "Asia/Colombo";

const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...options });

const dayFmt = fmt({ day: "2-digit" });
const monFmt = fmt({ month: "short" });
const weekdayFmt = fmt({ weekday: "short" });
const longDateFmt = fmt({ weekday: "long", day: "numeric", month: "long" });
const shortDateFmt = fmt({ weekday: "short", day: "numeric", month: "short" });
const timeFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hour: "numeric",
  minute: "2-digit",
});
const ymdFmt = fmt({ year: "numeric", month: "2-digit", day: "2-digit" });

export const dayOf = (iso: string) => dayFmt.format(new Date(iso));
export const monthOf = (iso: string) =>
  monFmt.format(new Date(iso)).toUpperCase();
export const weekdayOf = (iso: string) => weekdayFmt.format(new Date(iso));
export const longDate = (iso: string) => longDateFmt.format(new Date(iso));
export const shortDate = (iso: string) => shortDateFmt.format(new Date(iso));
export const timeOf = (iso: string) =>
  timeFmt.format(new Date(iso)).toLowerCase();
export const monthKey = (iso: string) =>
  fmt({ month: "long", year: "numeric" }).format(new Date(iso));

export function timeRange(startIso: string, endIso: string | null) {
  if (!endIso) return timeOf(startIso);
  const sameDay =
    ymdFmt.format(new Date(startIso)) === ymdFmt.format(new Date(endIso));
  if (!sameDay) return `${shortDate(startIso)} – ${shortDate(endIso)}`;
  return `${timeOf(startIso)} – ${timeOf(endIso)}`;
}

export function typeLabel(type: EventType) {
  if (type === "virtual") return "Online session";
  if (type === "industry_visit") return "Industry visit";
  return "Campus event";
}

export const CATEGORY_META: Record<
  EventCategory,
  { label: string; ink: string; tint: string; icon: string }
> = {
  workshop: {
    label: "Workshop",
    ink: "#253171",
    tint: "#EEF0F8",
    icon: "M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14",
  },
  hackathon: {
    label: "Hackathon",
    ink: "#BE185D",
    tint: "#FCEAF1",
    icon: "M13 3L5 14h6l-1 7 8-11h-6z",
  },
  career: {
    label: "Career",
    ink: "#15803D",
    tint: "#E9F5EC",
    icon: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  },
  industry_visit: {
    label: "Industry visit",
    ink: "#B45309",
    tint: "#FDF3E2",
    icon: "M4 21V8l8-5 8 5v13M9 21v-5h6v5M8 11h2M14 11h2",
  },
  online: {
    label: "Online session",
    ink: "#0F766E",
    tint: "#E7F4F2",
    icon: "M3 5h18v11H3zM8 20h8M12 16v4",
  },
};

export function categoryLabel(category: EventCategory | null | undefined) {
  if (!category) return null;
  return CATEGORY_META[category]?.label ?? null;
}

/** Display label for cards and detail pages: category if set, else type label. */
export function eventLabel(event: Pick<EventSummary, "type" | "category">) {
  return categoryLabel(event.category) ?? typeLabel(event.type);
}

export function placeOf(event: Pick<EventSummary, "type" | "location">) {
  if (event.type === "virtual") return "Online";
  return event.location?.trim() || "Venue to be announced";
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const TYPE_COVERS: Record<EventType, { bg: string; fg: string }> = {
  onsite: { bg: "#253171", fg: "#FFFFFF" },
  virtual: { bg: "#DCEBFB", fg: "#173B66" },
  industry_visit: { bg: "#F6E7CF", fg: "#7A4A0B" },
};

function luminance(hex: string) {
  let h = hex.slice(1);
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Cover colours for an event with no flyer: the admin's colour if set, else one per type. */
export function coverColors(event: Pick<EventSummary, "type" | "color_code">) {
  const code = event.color_code?.trim();
  if (code && HEX.test(code)) {
    return { bg: code, fg: luminance(code) > 0.45 ? "#111322" : "#FFFFFF" };
  }
  return TYPE_COVERS[event.type] ?? TYPE_COVERS.onsite;
}

const TYPE_FLYERS: Record<EventType, { bg: string; ink: string; accent: string }> = {
  onsite: { bg: "#253171", ink: "#FFFFFF", accent: "#8A94DC" },
  virtual: { bg: "#DCEBFB", ink: "#173B66", accent: "#7FB2E5" },
  industry_visit: { bg: "#F6E7CF", ink: "#7A4A0B", accent: "#E2B672" },
};

/** Colours for a drawn stand-in flyer: the admin's colour if set, else one per type. */
export function flyerPalette(event: Pick<EventSummary, "type" | "color_code">) {
  const code = event.color_code?.trim();
  if (code && HEX.test(code)) {
    const { bg, fg } = coverColors(event);
    return { bg, ink: fg, accent: fg === "#FFFFFF" ? "rgba(255,255,255,.28)" : "rgba(17,19,34,.16)" };
  }
  return TYPE_FLYERS[event.type] ?? TYPE_FLYERS.onsite;
}

/** Whether an event is on right now. */
export function isLive(
  event: Pick<EventSummary, "start_at" | "end_at">,
  now = Date.now(),
) {
  const start = new Date(event.start_at).getTime();
  const end = event.end_at ? new Date(event.end_at).getTime() : start;
  return start <= now && now < end;
}

/** "YYYY-MM-DD" in Sri Lanka time, for grouping events by day. */
const isoDayFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const dayKey = (iso: string | Date) =>
  isoDayFmt.format(typeof iso === "string" ? new Date(iso) : iso);

export function isPast(event: Pick<EventSummary, "start_at" | "end_at">) {
  return new Date(event.end_at ?? event.start_at).getTime() < Date.now();
}

/** Events that haven't finished yet, soonest first. */
export function upcomingOnly<T extends Pick<EventSummary, "start_at" | "end_at">>(
  events: T[],
) {
  return events
    .filter((e) => !isPast(e))
    .sort((a, b) => a.start_at.localeCompare(b.start_at));
}
