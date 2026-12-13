import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";

import {
  MAX_CALENDAR_DETAILS_LENGTH,
  MAX_GOOGLE_CALENDAR_URL_BYTES,
  buildEventPageUrl,
  buildGoogleCalendarUrl,
  formatGoogleCalendarDate,
} from "./calendar.ts";

const DEFAULT_EVENT_URL = "https://events.sliitsesc.org/events/sesc-tech-talk";

const baseEvent = {
  title: "SESC Tech Talk",
  description: "Join us for an interactive engineering session.",
  type: "onsite",
  start_at: "2026-05-10T10:00:00+05:30",
  end_at: "2026-05-10T12:00:00+05:30",
  location: "SLIIT Main Auditorium",
  meeting_url: null,
  eventUrl: DEFAULT_EVENT_URL,
};

test("T01 — Standard UTC timestamp formats to compact UTC", () => {
  assert.equal(
    formatGoogleCalendarDate("2026-05-10T04:30:00Z"),
    "20260510T043000Z",
  );
});

test("T02 — Sri Lanka timezone timestamp converts accurately to UTC", () => {
  assert.equal(
    formatGoogleCalendarDate("2026-05-10T10:00:00+05:30"),
    "20260510T043000Z",
  );
});

test("T03 — Early-morning Sri Lanka time crosses UTC date boundary", () => {
  assert.equal(
    formatGoogleCalendarDate("2026-05-10T01:00:00+05:30"),
    "20260509T193000Z",
  );
});

test("T04 — Equivalent instants across offsets produce identical output", () => {
  const representations = [
    "2026-05-10T04:30:00Z",
    "2026-05-10T04:30:00.000Z",
    "2026-05-10T10:00:00+05:30",
    "2026-05-10T10:00:00+0530",
    "2026-05-09T21:30:00-07:00",
    "2026-05-10 04:30:00+00",
    "2026-05-10T04:30:00.123456+00:00",
  ];

  for (const timestamp of representations) {
    assert.equal(formatGoogleCalendarDate(timestamp), "20260510T043000Z");
  }
});

test("T05 — Invalid or timezone-less start timestamp returns null", () => {
  const invalidStarts = [
    "not-a-date",
    "",
    "   ",
    null,
    undefined,
    "2026-05-10T10:00:00",
    "2026-05-10",
    "2026-02-30T10:00:00Z",
    "2026-05-10T25:00:00Z",
    "2026-05-10T10:00:00+25:00",
  ];

  for (const start_at of invalidStarts) {
    assert.equal(formatGoogleCalendarDate(start_at), null);
    assert.equal(buildGoogleCalendarUrl({ ...baseEvent, start_at }), null);
  }
});

test("T06 — Null or missing end timestamp returns null without inventing duration", () => {
  assert.equal(buildGoogleCalendarUrl({ ...baseEvent, end_at: null }), null);
  assert.equal(
    buildGoogleCalendarUrl({ ...baseEvent, end_at: undefined }),
    null,
  );
});

test("T07 — Invalid or timezone-less end timestamp returns null", () => {
  const invalidEnds = [
    "invalid-end",
    "",
    "2026-05-10T12:00:00",
    "2026-02-29T12:00:00Z",
  ];

  for (const end_at of invalidEnds) {
    assert.equal(buildGoogleCalendarUrl({ ...baseEvent, end_at }), null);
  }
});

test("T08 — End time before or equal to start time returns null", () => {
  // Earlier than start
  assert.equal(
    buildGoogleCalendarUrl({
      ...baseEvent,
      start_at: "2026-05-10T10:00:00+05:30",
      end_at: "2026-05-10T09:00:00+05:30",
    }),
    null,
  );

  // Equal to start (exact same string)
  assert.equal(
    buildGoogleCalendarUrl({
      ...baseEvent,
      start_at: "2026-05-10T10:00:00+05:30",
      end_at: "2026-05-10T10:00:00+05:30",
    }),
    null,
  );

  // Equal instant expressed in a different offset
  assert.equal(
    buildGoogleCalendarUrl({
      ...baseEvent,
      start_at: "2026-05-10T10:00:00+05:30",
      end_at: "2026-05-10T04:30:00Z",
    }),
    null,
  );

  // Sub-second difference that collapses after removing milliseconds
  assert.equal(
    buildGoogleCalendarUrl({
      ...baseEvent,
      start_at: "2026-05-10T04:30:00.000Z",
      end_at: "2026-05-10T04:30:00.500Z",
    }),
    null,
  );
});

test("T09 — Uses fixed Google Calendar origin, path, and TEMPLATE action", () => {
  const url = buildGoogleCalendarUrl({
    ...baseEvent,
    title: "https://evil.example/redirect",
    location: "//evil.example/location",
  });

  assert.ok(url);
  const parsed = new URL(url);
  assert.equal(parsed.origin, "https://calendar.google.com");
  assert.equal(parsed.pathname, "/calendar/render");
  assert.equal(parsed.searchParams.get("action"), "TEMPLATE");
});

test("T10 — Includes expected title, description with full details link, and location", () => {
  const url = buildGoogleCalendarUrl(baseEvent);
  assert.ok(url);

  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get("text"), baseEvent.title);
  assert.equal(
    parsed.searchParams.get("details"),
    `${baseEvent.description}\n\nFull details: ${DEFAULT_EVENT_URL}`,
  );
  assert.equal(parsed.searchParams.get("location"), baseEvent.location);
});

test("T11 — Properly URL-encodes special characters without double encoding", () => {
  const specialTitle = 'AI & Cyber Security #1 + Workshop? "Live"';
  const specialDescription = "Topics: C++ & Web? #2026 + Q&A 'Session'";
  const specialLocation = "Hall A & B #2 + Wing?";

  const url = buildGoogleCalendarUrl({
    ...baseEvent,
    title: specialTitle,
    description: specialDescription,
    location: specialLocation,
  });

  assert.ok(url);
  assert.equal(url.includes("#"), false);
  assert.equal(url.includes("%2526"), false);

  const parsed = new URL(url);
  assert.equal(parsed.hash, "");
  assert.equal(parsed.searchParams.get("text"), specialTitle);
  assert.equal(
    parsed.searchParams.get("details"),
    `${specialDescription}\n\nFull details: ${DEFAULT_EVENT_URL}`,
  );
  assert.equal(parsed.searchParams.get("location"), specialLocation);
});

test("T12 — Preserves Tamil, Sinhala, and emoji characters", () => {
  const multilingualEvent = {
    ...baseEvent,
    title: "SESC 🚀 මෘදුකාංග වැඩමුළුව | மென்பொருள் பட்டறை",
    description: "සියලුම සිසුන් සඳහා 📅 அனைவரும் வரவேற்கப்படுகிறார்கள் 🎓",
    location: "SLIIT මාලබේ / மாலபே 🏫",
  };

  const url = buildGoogleCalendarUrl(multilingualEvent);
  assert.ok(url);

  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get("text"), multilingualEvent.title);
  assert.equal(
    parsed.searchParams.get("details"),
    `${multilingualEvent.description}\n\nFull details: ${DEFAULT_EVENT_URL}`,
  );
  assert.equal(
    parsed.searchParams.get("location"),
    multilingualEvent.location,
  );
});

test("T13 — Preserves short multiline descriptions with appended event page link", () => {
  const multilineDescription = [
    "Agenda:",
    "1. Opening keynote & introductions",
    "2. Hands-on lab (bring your laptop)",
    "",
    "Notes:",
    "- Doors open 15 minutes early.",
    "- Refreshments provided.",
  ].join("\n");

  const url = buildGoogleCalendarUrl({
    ...baseEvent,
    description: multilineDescription,
  });

  assert.ok(url);
  const parsed = new URL(url);
  assert.equal(
    parsed.searchParams.get("details"),
    `${multilineDescription}\n\nFull details: ${DEFAULT_EVENT_URL}`,
  );
});

test("T14 — Omits location parameter when missing or blank", () => {
  for (const location of [null, undefined, "", "   "]) {
    const url = buildGoogleCalendarUrl({ ...baseEvent, location });
    assert.ok(url);
    const parsed = new URL(url);
    assert.equal(parsed.searchParams.has("location"), false);
  }
});

test("T15 — Virtual event location respects meeting_url visibility rules", () => {
  const meetingUrl = "https://meet.google.com/abc-defg-hij";

  // Exposed virtual meeting URL is included
  const visibleVirtualUrl = buildGoogleCalendarUrl({
    ...baseEvent,
    type: "virtual",
    location: null,
    meeting_url: meetingUrl,
    includeMeetingUrl: true,
  });
  assert.ok(visibleVirtualUrl);
  assert.equal(
    new URL(visibleVirtualUrl).searchParams.get("location"),
    meetingUrl,
  );

  // Restricted virtual meeting URL is NOT disclosed when not explicitly allowed
  const restrictedVirtualUrl = buildGoogleCalendarUrl({
    ...baseEvent,
    type: "virtual",
    location: null,
    meeting_url: meetingUrl,
    includeMeetingUrl: false,
  });
  assert.ok(restrictedVirtualUrl);
  assert.equal(
    new URL(restrictedVirtualUrl).searchParams.has("location"),
    false,
  );

  // Default behavior (omitted includeMeetingUrl) does not disclose meeting_url
  const defaultVirtualUrl = buildGoogleCalendarUrl({
    ...baseEvent,
    type: "virtual",
    location: "Zoom Webinar",
    meeting_url: meetingUrl,
  });
  assert.ok(defaultVirtualUrl);
  assert.equal(
    new URL(defaultVirtualUrl).searchParams.get("location"),
    "Zoom Webinar",
  );

  // Physical events never disclose meeting_url even if includeMeetingUrl is true
  const physicalWithMeetingUrl = buildGoogleCalendarUrl({
    ...baseEvent,
    type: "onsite",
    location: null,
    meeting_url: meetingUrl,
    includeMeetingUrl: true,
  });
  assert.ok(physicalWithMeetingUrl);
  assert.equal(
    new URL(physicalWithMeetingUrl).searchParams.has("location"),
    false,
  );
});

test("T16 — Formats start/end dates parameter accurately", () => {
  const url = buildGoogleCalendarUrl({
    ...baseEvent,
    start_at: "2026-05-10T01:00:00+05:30",
    end_at: "2026-05-10T10:00:00+05:30",
  });

  assert.ok(url);
  const parsed = new URL(url);
  assert.equal(
    parsed.searchParams.get("dates"),
    "20260509T193000Z/20260510T043000Z",
  );
});

test("T17 — Sets ctz parameter to Asia/Colombo", () => {
  const url = buildGoogleCalendarUrl(baseEvent);
  assert.ok(url);

  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get("ctz"), "Asia/Colombo");
});

test("T18 — Produces identical output under different host TZ configurations", () => {
  const calendarModuleUrl = new URL("./calendar.ts", import.meta.url).href;
  const script = `
    import { buildGoogleCalendarUrl, formatGoogleCalendarDate } from ${JSON.stringify(calendarModuleUrl)};
    const output = {
      tzOffset: new Date(2026, 4, 10, 10, 0).getTimezoneOffset(),
      formattedBoundary: formatGoogleCalendarDate("2026-05-10T01:00:00+05:30"),
      timezoneLess: formatGoogleCalendarDate("2026-05-10T10:00:00"),
      calendarUrl: buildGoogleCalendarUrl({
        title: "AI & Cyber Security #1 + Workshop?",
        description: "Line 1\\nLine 2",
        type: "onsite",
        start_at: "2026-05-10T10:00:00+05:30",
        end_at: "2026-05-10T12:00:00+05:30",
        location: "SLIIT Main Auditorium",
        meeting_url: null,
        eventUrl: "https://events.sliitsesc.org/events/ai-workshop",
      }),
    };
    process.stdout.write(JSON.stringify(output));
  `;

  const timezones = [
    "UTC",
    "Asia/Colombo",
    "America/New_York",
    "Pacific/Auckland",
  ];
  const results = timezones.map((tz) => {
    const raw = execFileSync(
      process.execPath,
      ["--input-type=module", "-e", script],
      {
        env: { ...process.env, TZ: tz },
        encoding: "utf8",
      },
    );
    return { tz, ...JSON.parse(raw) };
  });

  // Verify the host timezone actually varied across subprocess runs
  const distinctOffsets = new Set(results.map((r) => r.tzOffset));
  assert.ok(
    distinctOffsets.size >= 3,
    `Expected distinct host TZ offsets, got ${[...distinctOffsets].join(", ")}`,
  );

  for (const result of results) {
    assert.equal(result.formattedBoundary, "20260509T193000Z");
    assert.equal(result.timezoneLess, null);
    assert.equal(result.calendarUrl, results[0].calendarUrl);
  }
});

test("T19 — Defensive edges: blank title or invalid/missing eventUrl returns null, industry_visit uses location", () => {
  assert.equal(buildGoogleCalendarUrl({ ...baseEvent, title: "   " }), null);

  for (const eventUrl of [
    null,
    undefined,
    "",
    "   ",
    "not-a-url",
    "javascript:alert(1)",
  ]) {
    assert.equal(buildGoogleCalendarUrl({ ...baseEvent, eventUrl }), null);
  }

  const industryVisitUrl = buildGoogleCalendarUrl({
    ...baseEvent,
    description: "   ",
    type: "industry_visit",
    location: "WSO2 Colombo",
  });
  assert.ok(industryVisitUrl);
  const parsed = new URL(industryVisitUrl);
  assert.equal(
    parsed.searchParams.get("details"),
    `Full details: ${DEFAULT_EVENT_URL}`,
  );
  assert.equal(parsed.searchParams.get("location"), "WSO2 Colombo");
});

test("T20 — Short description is preserved verbatim with event link and no ellipsis", () => {
  const shortDescription =
    "Hands-on session covering TypeScript patterns.\nBring your laptop.";
  const url = buildGoogleCalendarUrl({
    ...baseEvent,
    description: shortDescription,
  });

  assert.ok(url);
  const parsed = new URL(url);
  const details = parsed.searchParams.get("details");
  assert.equal(
    details,
    `${shortDescription}\n\nFull details: ${DEFAULT_EVENT_URL}`,
  );
  assert.equal(details?.includes("…"), false);
});

test("T21 — Long description (10,000+ chars) is truncated with ellipsis, full link, and safe URL budget", () => {
  const paragraph =
    "Session module overview covering software architecture, testing strategies, and deployment pipelines.\n";
  const longDescription = paragraph.repeat(110); // > 10,000 characters
  assert.ok(longDescription.length >= 10_000);

  const url = buildGoogleCalendarUrl({
    ...baseEvent,
    description: longDescription,
  });

  assert.ok(url);
  assert.ok(
    Buffer.byteLength(url, "utf8") <= MAX_GOOGLE_CALENDAR_URL_BYTES,
    `Expected serialized URL <= ${MAX_GOOGLE_CALENDAR_URL_BYTES} bytes, got ${Buffer.byteLength(url, "utf8")}`,
  );

  const parsed = new URL(url);
  const details = parsed.searchParams.get("details");
  assert.ok(details);
  assert.ok(details.length <= MAX_CALENDAR_DETAILS_LENGTH);
  assert.ok(details.startsWith(paragraph));
  assert.ok(details.endsWith(`…\n\nFull details: ${DEFAULT_EVENT_URL}`));
  assert.notEqual(
    details,
    `${longDescription}\n\nFull details: ${DEFAULT_EVENT_URL}`,
  );
});

test("T22 — Unicode-heavy descriptions (Tamil, Sinhala, emojis) avoid broken surrogates, U+FFFD, and stay within URL budget", () => {
  // Case A: > 10,000 chars mixing Sinhala, Tamil, surrogate-pair emojis, ZWJ emoji, and flag
  const unicodeChunk =
    "SESC 🚀 මෘදුකාංග වැඩමුළුව | மென்பொருள் பட்டறை 👨‍💻📅🎓🇱🇰\n";
  const veryLongUnicode = unicodeChunk.repeat(220);
  assert.ok(veryLongUnicode.length >= 10_000);

  // Case B: < 1,500 UTF-16 code units, yet > 7,500 bytes after percent-encoding
  const mediumUnicode = "මෘදුකාංග🚀".repeat(120); // 1,200 code units, ~10 KB encoded
  assert.ok(mediumUnicode.length < MAX_CALENDAR_DETAILS_LENGTH);

  // Case C: Odd UTF-16 offset right before 2-code-unit emoji to test surrogate boundary
  const expectedSuffix = `…\n\nFull details: ${DEFAULT_EVENT_URL}`;
  const maxBody =
    MAX_CALENDAR_DETAILS_LENGTH - `\n\nFull details: ${DEFAULT_EVENT_URL}`.length - 1;
  const boundaryAsciiPrefix = "a".repeat(maxBody - 1);
  const surrogateBoundary = `${boundaryAsciiPrefix}${"🚀".repeat(25)}`;

  for (const description of [veryLongUnicode, mediumUnicode, surrogateBoundary]) {
    const url = buildGoogleCalendarUrl({
      ...baseEvent,
      description,
    });

    assert.ok(url);
    assert.ok(
      Buffer.byteLength(url, "utf8") <= MAX_GOOGLE_CALENDAR_URL_BYTES,
      `Expected serialized URL <= ${MAX_GOOGLE_CALENDAR_URL_BYTES} bytes, got ${Buffer.byteLength(url, "utf8")}`,
    );

    const parsed = new URL(url);
    const details = parsed.searchParams.get("details");
    assert.ok(details);
    assert.equal(details.isWellFormed(), true);
    assert.equal(details.includes("\uFFFD"), false);
    assert.ok(details.length <= MAX_CALENDAR_DETAILS_LENGTH);
    assert.ok(details.endsWith(expectedSuffix));

    const retainedPrefix = details.slice(0, -expectedSuffix.length);
    assert.ok(retainedPrefix.length > 0);
    assert.equal(description.startsWith(retainedPrefix), true);
  }

  // Confirm the 2-code-unit emoji at the boundary was dropped intact rather than split
  const boundaryUrl = buildGoogleCalendarUrl({
    ...baseEvent,
    description: surrogateBoundary,
  });
  assert.ok(boundaryUrl);
  const boundaryDetails = new URL(boundaryUrl).searchParams.get("details");
  assert.equal(boundaryDetails, `${boundaryAsciiPrefix}${expectedSuffix}`);
});

test("T23 — Boundary cases immediately below, at, and above effective truncation threshold", () => {
  const suffix = `\n\nFull details: ${DEFAULT_EVENT_URL}`;
  const threshold = MAX_CALENDAR_DETAILS_LENGTH - suffix.length;

  // Immediately below threshold: preserved without ellipsis
  const belowDesc = "b".repeat(threshold - 1);
  const belowUrl = buildGoogleCalendarUrl({
    ...baseEvent,
    description: belowDesc,
  });
  assert.ok(belowUrl);
  const belowDetails = new URL(belowUrl).searchParams.get("details");
  assert.equal(belowDetails, `${belowDesc}${suffix}`);
  assert.equal(belowDetails?.length, MAX_CALENDAR_DETAILS_LENGTH - 1);
  assert.equal(belowDetails?.includes("…"), false);

  // Exactly at threshold: preserved without ellipsis
  const exactDesc = "e".repeat(threshold);
  const exactUrl = buildGoogleCalendarUrl({
    ...baseEvent,
    description: exactDesc,
  });
  assert.ok(exactUrl);
  const exactDetails = new URL(exactUrl).searchParams.get("details");
  assert.equal(exactDetails, `${exactDesc}${suffix}`);
  assert.equal(exactDetails?.length, MAX_CALENDAR_DETAILS_LENGTH);
  assert.equal(exactDetails?.includes("…"), false);

  // Immediately above threshold: truncated by 1 char + ellipsis so total stays at limit
  const aboveDesc = "x".repeat(threshold + 1);
  const aboveUrl = buildGoogleCalendarUrl({
    ...baseEvent,
    description: aboveDesc,
  });
  assert.ok(aboveUrl);
  const aboveDetails = new URL(aboveUrl).searchParams.get("details");
  assert.equal(aboveDetails, `${"x".repeat(threshold - 1)}…${suffix}`);
  assert.equal(aboveDetails?.length, MAX_CALENDAR_DETAILS_LENGTH);
});

test("T24 — Missing or whitespace-only description includes only the full details link", () => {
  for (const description of [null, undefined, "", "   ", "\n\t  "]) {
    const url = buildGoogleCalendarUrl({
      ...baseEvent,
      description,
    });
    assert.ok(url);

    const parsed = new URL(url);
    const details = parsed.searchParams.get("details");
    assert.equal(details, `Full details: ${DEFAULT_EVENT_URL}`);
    assert.equal(details?.includes("…"), false);
  }
});

test("T25 — Event page URL construction encodes slugs cleanly without double encoding", () => {
  // Default fallback for missing, blank, or non-HTTP(S) base URLs
  for (const invalidBase of [
    undefined,
    null,
    "",
    "   ",
    "not-a-url",
    "javascript:alert(1)",
  ]) {
    assert.equal(
      buildEventPageUrl(invalidBase, "cloud-workshop"),
      "https://events.sliitsesc.org/events/cloud-workshop",
    );
  }

  // Trailing slash normalization & custom origins
  assert.equal(
    buildEventPageUrl("https://events.sliitsesc.org/", "cloud-workshop"),
    "https://events.sliitsesc.org/events/cloud-workshop",
  );
  assert.equal(
    buildEventPageUrl("https://preview-123.vercel.app", "cloud-workshop"),
    "https://preview-123.vercel.app/events/cloud-workshop",
  );
  assert.equal(
    buildEventPageUrl("http://localhost:3000", "cloud-workshop"),
    "http://localhost:3000/events/cloud-workshop",
  );

  // Special characters in slug are encoded as a single path segment without double encoding
  const encodedEventUrl = buildEventPageUrl(
    "https://events.sliitsesc.org",
    "ai & cyber #1/lab?v=2",
  );
  assert.equal(
    encodedEventUrl,
    "https://events.sliitsesc.org/events/ai%20%26%20cyber%20%231%2Flab%3Fv%3D2",
  );

  const calendarUrl = buildGoogleCalendarUrl({
    ...baseEvent,
    description: "Short intro",
    eventUrl: encodedEventUrl,
  });
  assert.ok(calendarUrl);

  const decodedDetails = new URL(calendarUrl).searchParams.get("details");
  assert.equal(decodedDetails, `Short intro\n\nFull details: ${encodedEventUrl}`);
  assert.equal(decodedDetails?.includes("%2520"), false);
  assert.equal(decodedDetails?.includes("%2526"), false);
  assert.equal(decodedDetails?.includes("%2523"), false);
});

test("T26 — Impossible URL budget returns null safely without truncating non-description fields", () => {
  // Oversized title exceeds 7,500 bytes even with description omitted
  assert.equal(
    buildGoogleCalendarUrl({
      ...baseEvent,
      title: "T".repeat(8000),
      description: "Short description",
    }),
    null,
  );

  // Oversized location exceeds 7,500 bytes
  assert.equal(
    buildGoogleCalendarUrl({
      ...baseEvent,
      location: "L".repeat(8000),
    }),
    null,
  );

  // Oversized virtual meeting_url exceeds 7,500 bytes
  assert.equal(
    buildGoogleCalendarUrl({
      ...baseEvent,
      type: "virtual",
      location: null,
      meeting_url: `https://meet.google.com/${"a".repeat(8000)}`,
      includeMeetingUrl: true,
    }),
    null,
  );

  // eventUrl whose "Full details: <url>" exceeds MAX_CALENDAR_DETAILS_LENGTH
  // (even while well under 7,500 bytes) returns null rather than exceeding limit or truncating URL
  const overDetailsLimitEventUrl = `https://events.sliitsesc.org/events/${"s".repeat(MAX_CALENDAR_DETAILS_LENGTH)}`;
  assert.equal(
    buildGoogleCalendarUrl({
      ...baseEvent,
      eventUrl: overDetailsLimitEventUrl,
    }),
    null,
  );

  // eventUrl whose "Full details: <url>" is exactly MAX_CALENDAR_DETAILS_LENGTH fits as link-only
  const linkPrefix = "Full details: https://events.sliitsesc.org/events/";
  const exactLimitEventUrl = `https://events.sliitsesc.org/events/${"s".repeat(MAX_CALENDAR_DETAILS_LENGTH - linkPrefix.length)}`;
  const exactLimitUrl = buildGoogleCalendarUrl({
    ...baseEvent,
    eventUrl: exactLimitEventUrl,
  });
  assert.ok(exactLimitUrl);
  const exactLimitDetails = new URL(exactLimitUrl).searchParams.get("details");
  assert.equal(exactLimitDetails, `Full details: ${exactLimitEventUrl}`);
  assert.equal(exactLimitDetails?.length, MAX_CALENDAR_DETAILS_LENGTH);

  // Oversized eventUrl exceeding 7,500 bytes returns null
  assert.equal(
    buildGoogleCalendarUrl({
      ...baseEvent,
      eventUrl: `https://events.sliitsesc.org/events/${"s".repeat(8000)}`,
    }),
    null,
  );

  // Tight budget where non-description fields + link fit, leaving too few bytes
  // for even 1 description char + ellipsis (%E2%80%A6) + blank line (%0A%0A)
  const baselineLinkOnlyUrl = buildGoogleCalendarUrl({
    ...baseEvent,
    title: "T",
    location: null,
    description: null,
  });
  assert.ok(baselineLinkOnlyUrl);
  const remainingBytes =
    MAX_GOOGLE_CALENDAR_URL_BYTES - Buffer.byteLength(baselineLinkOnlyUrl, "utf8");
  const tightTitle = "T".repeat(1 + remainingBytes - 5);
  const tightUrl = buildGoogleCalendarUrl({
    ...baseEvent,
    title: tightTitle,
    location: null,
    description: "Description that cannot fit into remaining bytes",
  });
  assert.ok(tightUrl);
  assert.ok(
    Buffer.byteLength(tightUrl, "utf8") <= MAX_GOOGLE_CALENDAR_URL_BYTES,
  );
  const parsedTight = new URL(tightUrl);
  assert.equal(parsedTight.searchParams.get("text"), tightTitle);
  assert.equal(
    parsedTight.searchParams.get("details"),
    `Full details: ${DEFAULT_EVENT_URL}`,
  );
});
