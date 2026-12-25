import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  type EventSummary,
  categoryLabel,
  dayOf,
  eventLabel,
  flyerPalette,
  monthOf,
  placeOf,
  seatsLeft,
  shortDate,
  timeOf,
  weekdayOf,
} from "@/lib/event-display";

/** Date stamp in a thin outlined box: weekday on top, day and month below. */
export function Stamp({
  iso,
  className,
}: {
  iso: string;
  className?: string;
}) {
  return (
    <span className={cn("stamp tabular", className)} aria-hidden="true">
      <span className="stamp-h">{weekdayOf(iso)}</span>
      <span className="stamp-n">{dayOf(iso)}</span>
      <span className="stamp-s">{monthOf(iso).toLowerCase()}</span>
    </span>
  );
}

function hash(value: string) {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function wrapWords(text: string, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Stand-in flyer drawn from the event itself, for events that don't have an
 * uploaded flyer yet: a circle or a big date numeral, with the SESC slashes.
 */
export function FlyerArt({ event }: { event: EventSummary }) {
  const { bg, ink, accent } = flyerPalette(event);
  const variant = hash(event.id) % 2;
  const bars = (
    <g fill={ink} transform="translate(300 34) skewX(-32)">
      <rect width="9" height="30" />
      <rect x="17" width="9" height="30" />
      <rect x="34" width="9" height="30" />
    </g>
  );
  const venue = placeOf(event).split(",")[0];

  return (
    <svg
      viewBox="0 0 400 500"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      className="absolute inset-0 h-full w-full"
      style={{ fontFamily: "var(--font-visuelt), system-ui, sans-serif" }}
    >
      <rect width="400" height="500" fill={bg} />
      {variant === 0 ? (
        <>
          <circle cx="318" cy="372" r="168" fill={accent} opacity="0.6" />
          {bars}
          <text fontSize="44" fontWeight="500" letterSpacing="-1.6" fill={ink}>
            {wrapWords(event.title, 13)
              .slice(0, 4)
              .map((line, i) => (
                <tspan key={i} x="32" y={128 + i * 46}>
                  {line}
                </tspan>
              ))}
          </text>
        </>
      ) : (
        <>
          <text
            x="22"
            y="262"
            fontSize="236"
            fontWeight="200"
            letterSpacing="-14"
            fill={accent}
          >
            {Number(dayOf(event.start_at))}
          </text>
          {bars}
          <text fontSize="34" fontWeight="500" letterSpacing="-1.1" fill={ink}>
            {wrapWords(event.title, 17)
              .slice(0, 3)
              .map((line, i) => (
                <tspan key={i} x="32" y={318 + i * 37}>
                  {line}
                </tspan>
              ))}
          </text>
        </>
      )}
      <text x="32" y="58" fontSize="15" fontWeight="400" fill={ink}>
        SESC · {eventLabel(event)}
      </text>
      <line x1="32" x2="368" y1="432" y2="432" stroke={ink} strokeOpacity="0.35" />
      <text x="32" y="464" fontSize="16" fontWeight="500" fill={ink}>
        {shortDate(event.start_at)} · {timeOf(event.start_at)}
      </text>
      <text
        x="368"
        y="464"
        textAnchor="end"
        fontSize="15"
        fill={ink}
        fillOpacity="0.8"
      >
        {venue.length > 22 ? `${venue.slice(0, 21)}…` : venue}
      </text>
    </svg>
  );
}

/** The event's flyer at 4:5, or the drawn stand-in when none was uploaded. */
export function Flyer({
  event,
  className,
  sizes = "(min-width: 1000px) 25vw, 50vw",
  priority = false,
}: {
  event: EventSummary;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  return (
    <span className={cn("flyer-img", className)}>
      {event.flyer_image_url ? (
        <Image
          src={event.flyer_image_url}
          alt=""
          fill
          sizes={sizes}
          priority={priority}
          unoptimized
          className="object-cover object-top"
        />
      ) : (
        <FlyerArt event={event} />
      )}
    </span>
  );
}

/** A flyer in a thin outlined card with its title and date underneath. */
export function FlyerCard({
  event,
  className,
  style,
}: {
  event: EventSummary;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <Link
      href={`/events/${event.slug}`}
      className={cn("fc", className)}
      style={style}
    >
      <Flyer event={event} />
      <span className="fc-cap">
        <span className="fc-t">{event.title}</span>
        <span className="tabular shrink-0 whitespace-nowrap text-xs text-mut">
          {shortDate(event.start_at)}
        </span>
      </span>
    </Link>
  );
}

/** Small status pill used in lists: registered, online, past. */
export function EventTag({
  event,
  registered,
}: {
  event: EventSummary;
  registered?: boolean;
}) {
  if (registered) return <span className="tag text-ink">Registered</span>;
  const cat = categoryLabel(event.category);
  if (cat) return <span className="tag">{cat}</span>;
  if (event.type === "virtual") return <span className="tag">Online</span>;
  if (event.type === "industry_visit") return <span className="tag">Visit</span>;
  return null;
}

/** "N seats left" or "Full", coloured as in the design. */
export function SeatCount({ event }: { event: EventSummary }) {
  const left = seatsLeft(event);
  if (left === null) return null;
  if (left === 0) {
    return <span className="text-sm font-medium text-full">Full</span>;
  }
  return (
    <span
      className={cn(
        "tabular text-sm font-medium",
        left <= 10 ? "text-low" : "text-ok",
      )}
    >
      {left} {left === 1 ? "seat" : "seats"} left
    </span>
  );
}

/** One line of the events list: stamp, flyer thumbnail, title, time, seats. */
export function EventRow({
  event,
  registered = false,
  past = false,
}: {
  event: EventSummary;
  registered?: boolean;
  past?: boolean;
}) {
  return (
    <Link
      href={`/events/${event.slug}`}
      className={cn("ev-row", past && "text-mut")}
    >
      <Stamp iso={event.start_at} />
      <Flyer event={event} className="fth" sizes="44px" />
      <span className="flex min-w-0 flex-col gap-1.5">
        <span className="text-[17px] leading-tight tracking-[-0.01em] md:text-lg">
          {event.title}
        </span>
        <span className="truncate text-sm text-mut">
          {eventLabel(event)} · {placeOf(event)}
          <span className="r-meta hidden"> · {timeOf(event.start_at)}</span>
        </span>
      </span>
      <span className="r-time tabular text-sm">{timeOf(event.start_at)}</span>
      <span className="r-seat flex justify-end">
        {past ? (
          <span className="tag">Ended</span>
        ) : registered || seatsLeft(event) === null ? (
          <EventTag event={event} registered={registered} />
        ) : (
          <SeatCount event={event} />
        )}
      </span>
      <ArrowRight className="go h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
    </Link>
  );
}
