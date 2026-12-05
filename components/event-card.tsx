import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/utils";
import {
  type EventSummary,
  coverColors,
  dayOf,
  monthOf,
  placeOf,
  timeOf,
  typeLabel,
  weekdayOf,
} from "@/lib/event-display";

export function DateBadge({
  iso,
  className,
}: {
  iso: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "tabular flex flex-col items-center rounded-[10px] bg-white px-2.5 py-1.5 leading-[1.05] text-brand-ink",
        className,
      )}
    >
      <b className="text-[19px] font-extrabold">{dayOf(iso)}</b>
      <span className="text-[11px] font-semibold text-muted-foreground">
        {monthOf(iso)}
      </span>
    </span>
  );
}

/** Flyer image if there is one, otherwise a soft colour cover with the title. */
export function EventCover({
  event,
  className,
  titleClassName,
  sizes = "(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw",
  priority = false,
  fit = "cover",
  children,
}: {
  event: EventSummary;
  className?: string;
  titleClassName?: string;
  sizes?: string;
  priority?: boolean;
  /** "contain" shows the whole flyer (detail page); "cover" fills the card. */
  fit?: "cover" | "contain";
  children?: React.ReactNode;
}) {
  const colors = coverColors(event);

  return (
    <div
      className={cn("relative overflow-hidden", className)}
      style={{ backgroundColor: colors.bg, color: colors.fg }}
    >
      {event.flyer_image_url && fit === "contain" && (
        <Image
          src={event.flyer_image_url}
          alt=""
          fill
          sizes="10vw"
          unoptimized
          aria-hidden="true"
          className="scale-125 object-cover opacity-60 blur-2xl"
        />
      )}
      {event.flyer_image_url ? (
        <Image
          src={event.flyer_image_url}
          alt=""
          fill
          sizes={sizes}
          priority={priority}
          unoptimized
          className={cn(
            "cover-zoom",
            fit === "contain" ? "object-contain" : "object-cover object-top",
          )}
        />
      ) : (
        <div className="cover-zoom absolute inset-0 flex origin-bottom-left flex-col justify-end p-4">
          <span
            className={cn(
              "line-clamp-3 max-w-[90%] text-[24px] font-extrabold leading-[1.04] tracking-display",
              titleClassName,
            )}
          >
            {event.title}
          </span>
        </div>
      )}
      {children}
    </div>
  );
}

export function EventCard({
  event,
  registered = false,
  full = false,
  delay = 0,
}: {
  event: EventSummary;
  registered?: boolean;
  full?: boolean;
  delay?: number;
}) {
  return (
    <Link
      href={`/events/${event.slug}`}
      className="card-lift enter group flex flex-col gap-3.5 rounded-[18px] focus-visible:outline-offset-4"
      style={{ "--d": `${delay}ms` } as React.CSSProperties}
    >
      <EventCover event={event} className="aspect-[4/3] rounded-[18px]">
        <DateBadge iso={event.start_at} className="absolute left-3.5 top-3.5" />
        {registered ? (
          <span className="absolute right-3.5 top-3.5 rounded-full bg-white px-2.5 py-1.5 text-xs font-bold text-seat-ok">
            Registered
          </span>
        ) : full ? (
          <span className="absolute right-3.5 top-3.5 rounded-full bg-brand-ink px-2.5 py-1.5 text-xs font-bold text-white">
            Full
          </span>
        ) : null}
      </EventCover>
      <div className="flex flex-col gap-1 px-0.5">
        <span className="text-[13px] font-semibold text-subtle">
          {typeLabel(event.type)}
        </span>
        <span className="text-[17px] font-bold leading-snug tracking-[-0.02em] text-brand-ink">
          {event.title}
        </span>
        <span className="tabular text-sm text-muted-foreground">
          {weekdayOf(event.start_at)} · {timeOf(event.start_at)} ·{" "}
          {placeOf(event)}
        </span>
      </div>
    </Link>
  );
}

export function SectionHeading({
  title,
  count,
  action,
}: {
  title: string;
  count?: number;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex items-baseline justify-between gap-4">
      <h2 className="text-[26px] font-extrabold tracking-[-0.03em] text-brand-ink md:text-[28px]">
        {title}
        {typeof count === "number" && (
          <span className="tabular ml-2 font-semibold text-subtle">
            {count}
          </span>
        )}
      </h2>
      {action}
    </div>
  );
}
