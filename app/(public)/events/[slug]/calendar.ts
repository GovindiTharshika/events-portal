const GOOGLE_CALENDAR_BASE_URL = "https://calendar.google.com/calendar/render";
const DEFAULT_SITE_ORIGIN = "https://events.sliitsesc.org";
const SRI_LANKA_TIMEZONE = "Asia/Colombo";
const FULL_DETAILS_PREFIX = "Full details: ";
const DETAILS_SEPARATOR = "\n\n";
const ELLIPSIS = "…";

/**
 * Maximum length (in UTF-16 code units) for the complete decoded Google
 * Calendar `details` parameter, including the appended event page link.
 */
export const MAX_CALENDAR_DETAILS_LENGTH = 1500;

/**
 * Conservative internal safety budget (in bytes) for the complete serialized
 * Google Calendar URL to stay safely below Google Calendar's ~8 KB URL limit
 * even after percent-encoding Unicode and special characters.
 */
export const MAX_GOOGLE_CALENDAR_URL_BYTES = 7500;

const utf8Encoder = new TextEncoder();
const graphemeSegmenter = new Intl.Segmenter("en", { granularity: "grapheme" });

/**
 * Matches ISO 8601 / PostgreSQL timestamps with an explicit timezone designator
 * (`Z` or a UTC offset such as `+05:30`, `+0530`, or `+00`).
 * Timezone-less strings are rejected so conversion never depends on the host
 * machine's local timezone.
 */
const ISO_TIMESTAMP_WITH_TIMEZONE_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})[Tt ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(?:([Zz])|([+-])(\d{2})(?::?(\d{2}))?)$/;

export type CalendarEventType = "onsite" | "virtual" | "industry_visit";

export type CalendarEventInput = {
  title: string;
  description?: string | null;
  type: CalendarEventType;
  start_at: string | null | undefined;
  end_at: string | null | undefined;
  location?: string | null;
  meeting_url?: string | null;
  /**
   * Required canonical absolute URL of the public event details page (e.g.
   * `https://events.sliitsesc.org/events/<slug>`). Appended to the calendar
   * `details` parameter as `Full details: <eventUrl>`.
   */
  eventUrl: string;
  /**
   * Set to `true` only when the calling UI already exposes `meeting_url` to
   * the current visitor. Defaults to `false` to avoid unintended disclosure.
   */
  includeMeetingUrl?: boolean;
};

function parseHttpUrl(value: string | null | undefined): URL | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed
      : null;
  } catch {
    return null;
  }
}

/**
 * Constructs a canonical absolute event page URL from a configured site base
 * URL and event slug, encoding the slug as a single URL path segment.
 * Falls back to `https://events.sliitsesc.org` when `baseUrl` is missing or
 * not a valid HTTP(S) URL.
 */
export function buildEventPageUrl(
  baseUrl: string | null | undefined,
  slug: string,
): string {
  const origin = parseHttpUrl(baseUrl)?.origin ?? DEFAULT_SITE_ORIGIN;
  return new URL(`/events/${encodeURIComponent(slug)}`, origin).toString();
}

function getUtf8ByteLength(value: string): number {
  return utf8Encoder.encode(value).byteLength;
}

function collectGraphemes(text: string, maxCodeUnits: number): string[] {
  if (maxCodeUnits <= 0) {
    return [];
  }

  const graphemes: string[] = [];
  let usedLength = 0;

  for (const { segment } of graphemeSegmenter.segment(text)) {
    if (usedLength + segment.length > maxCodeUnits) {
      break;
    }
    graphemes.push(segment);
    usedLength += segment.length;
  }

  return graphemes;
}

function parseTimestampWithTimezone(
  value: string | null | undefined,
): Date | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  const match = ISO_TIMESTAMP_WITH_TIMEZONE_PATTERN.exec(trimmed);
  if (!match) {
    return null;
  }

  const [
    ,
    yearStr,
    monthStr,
    dayStr,
    hourStr,
    minuteStr,
    secondStr = "00",
    fractionStr,
    zulu,
    offsetSign,
    offsetHourStr,
    offsetMinuteStr = "00",
  ] = match;

  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  const second = Number(secondStr);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }

  // Reject impossible calendar dates (e.g. 2026-02-30) that JS Date rolls over.
  const calendarCheck = new Date(0);
  calendarCheck.setUTCFullYear(year, month - 1, day);
  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() !== month - 1 ||
    calendarCheck.getUTCDate() !== day
  ) {
    return null;
  }

  let normalizedTimezone = "Z";
  if (!zulu) {
    const offsetHour = Number(offsetHourStr);
    const offsetMinute = Number(offsetMinuteStr);
    if (offsetHour > 23 || offsetMinute > 59) {
      return null;
    }
    normalizedTimezone = `${offsetSign}${offsetHourStr}:${offsetMinuteStr}`;
  }

  const fraction = fractionStr
    ? `.${fractionStr.slice(0, 3).padEnd(3, "0")}`
    : "";
  const normalizedIso = `${yearStr}-${monthStr}-${dayStr}T${hourStr}:${minuteStr}:${secondStr}${fraction}${normalizedTimezone}`;

  const parsed = new Date(normalizedIso);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function formatUtcDate(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

/**
 * Formats an ISO timestamp with an explicit timezone into Google Calendar's
 * compact UTC format (`YYYYMMDDTHHMMSSZ`).
 * Returns `null` for missing, invalid, or timezone-less values.
 */
export function formatGoogleCalendarDate(
  timestamp: string | null | undefined,
): string | null {
  const parsed = parseTimestampWithTimezone(timestamp);
  if (!parsed) {
    return null;
  }

  return formatUtcDate(parsed);
}

function resolveCalendarLocation(event: CalendarEventInput): string | null {
  if (event.type === "virtual" && event.includeMeetingUrl) {
    const meetingUrl = event.meeting_url?.trim();
    if (meetingUrl) {
      return meetingUrl;
    }
  }

  const location = event.location?.trim();
  return location ? location : null;
}

/**
 * Builds a Google Calendar template URL for an event.
 * - Requires a valid HTTP(S) `eventUrl` and guarantees the complete decoded
 *   `details` field never exceeds `MAX_CALENDAR_DETAILS_LENGTH` without
 *   truncating `eventUrl` or splitting Unicode grapheme clusters.
 * - Guarantees the serialized URL stays within `MAX_GOOGLE_CALENDAR_URL_BYTES`
 *   by reducing only the description while preserving `eventUrl`, title, dates,
 *   timezone, and location.
 * - Returns `null` when required fields are invalid or when the URL/details
 *   cannot fit within the limits even after removing the description.
 */
export function buildGoogleCalendarUrl(
  event: CalendarEventInput,
): string | null {
  if (typeof event.title !== "string" || event.title.trim().length === 0) {
    return null;
  }

  const normalizedEventUrl = parseHttpUrl(event.eventUrl)?.toString();
  if (!normalizedEventUrl) {
    return null;
  }

  const linkLine = `${FULL_DETAILS_PREFIX}${normalizedEventUrl}`;
  if (linkLine.length > MAX_CALENDAR_DETAILS_LENGTH) {
    return null;
  }

  const startDate = parseTimestampWithTimezone(event.start_at);
  const endDate = parseTimestampWithTimezone(event.end_at);

  if (!startDate || !endDate || endDate.getTime() <= startDate.getTime()) {
    return null;
  }

  const formattedStart = formatUtcDate(startDate);
  const formattedEnd = formatUtcDate(endDate);

  if (formattedStart === formattedEnd) {
    return null;
  }

  const resolvedLocation = resolveCalendarLocation(event);
  const suffix = `${DETAILS_SEPARATOR}${linkLine}`;

  const serializeCalendarUrl = (details: string): string => {
    const url = new URL(GOOGLE_CALENDAR_BASE_URL);
    const params = new URLSearchParams();

    params.set("action", "TEMPLATE");
    params.set("text", event.title);
    params.set("details", details);

    if (resolvedLocation) {
      params.set("location", resolvedLocation);
    }

    params.set("dates", `${formattedStart}/${formattedEnd}`);
    params.set("ctz", SRI_LANKA_TIMEZONE);

    url.search = params.toString();
    return url.toString();
  };

  const description =
    typeof event.description === "string" &&
    event.description.trim().length > 0
      ? event.description
      : null;

  if (!description) {
    const linkOnlyUrl = serializeCalendarUrl(linkLine);
    return getUtf8ByteLength(linkOnlyUrl) <= MAX_GOOGLE_CALENDAR_URL_BYTES
      ? linkOnlyUrl
      : null;
  }

  // Fast path: full description + backlink fit within both char and byte limits.
  const maxUntruncatedBody = MAX_CALENDAR_DETAILS_LENGTH - suffix.length;
  if (description.length <= maxUntruncatedBody) {
    const fullUrl = serializeCalendarUrl(`${description}${suffix}`);
    if (getUtf8ByteLength(fullUrl) <= MAX_GOOGLE_CALENDAR_URL_BYTES) {
      return fullUrl;
    }
  }

  // Truncated path: cap description on grapheme boundaries to stay within both limits.
  const maxTruncatedBody =
    MAX_CALENDAR_DETAILS_LENGTH - suffix.length - ELLIPSIS.length;
  const graphemes = collectGraphemes(description, maxTruncatedBody);
  const buildTruncatedUrl = (count: number): string => {
    const prefix = graphemes.slice(0, count).join("").trimEnd();
    return serializeCalendarUrl(
      prefix ? `${prefix}${ELLIPSIS}${suffix}` : linkLine,
    );
  };

  // Every truncated candidate must be strictly shorter than the full description.
  const maxCount =
    graphemes.join("").length < description.length
      ? graphemes.length
      : graphemes.length - 1;

  if (maxCount > 0) {
    const charCappedUrl = buildTruncatedUrl(maxCount);
    if (getUtf8ByteLength(charCappedUrl) <= MAX_GOOGLE_CALENDAR_URL_BYTES) {
      return charCappedUrl;
    }
  }

  // Serialized URL still exceeded safety budget (e.g. percent-encoded Unicode).
  const linkOnlyUrl = serializeCalendarUrl(linkLine);
  if (getUtf8ByteLength(linkOnlyUrl) > MAX_GOOGLE_CALENDAR_URL_BYTES) {
    return null;
  }

  let bestUrl = linkOnlyUrl;
  let low = 1;
  let high = maxCount - 1;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidateUrl = buildTruncatedUrl(mid);

    if (getUtf8ByteLength(candidateUrl) <= MAX_GOOGLE_CALENDAR_URL_BYTES) {
      bestUrl = candidateUrl;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return bestUrl;
}
