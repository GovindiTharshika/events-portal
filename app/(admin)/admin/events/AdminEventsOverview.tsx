import Link from "next/link";

import { Flyer, Stamp } from "@/components/event-card";
import {
  type EventSummary,
  placeOf,
  shortDate,
  timeOf,
  typeLabel,
} from "@/lib/event-display";
import { cn } from "@/lib/utils";
import { DeleteEventButton } from "./shared/DeleteEventButton";

export type EventStatus = "draft" | "published" | "archived";

export type AdminEvent = EventSummary & {
  status: EventStatus;
  capacity: number | null;
  /** Active registrations. */
  registrations: number;
  /** Whether the event has finished. */
  ended: boolean;
};

/** Stat boxes and the events list, grouped into upcoming, drafts and past. */
export function AdminEventsOverview({
  rows,
  userCount,
}: {
  rows: AdminEvent[];
  userCount: number | null;
}) {
  const soonestFirst = (a: AdminEvent, b: AdminEvent) =>
    a.start_at.localeCompare(b.start_at);
  const upcoming = rows
    .filter((r) => r.status === "published" && !r.ended)
    .sort(soonestFirst);
  const drafts = rows.filter((r) => r.status === "draft").sort(soonestFirst);
  const past = rows.filter(
    (r) => r.status === "archived" || (r.status === "published" && r.ended),
  );
  const totalRegs = rows.reduce((sum, r) => sum + r.registrations, 0);
  const next = upcoming[0];

  const stats = [
    { label: "Upcoming", value: String(upcoming.length), note: "on the portal" },
    { label: "Drafts", value: String(drafts.length), note: "admins only" },
    { label: "Registrations", value: String(totalRegs), note: "all events" },
    {
      label: "Members",
      value: userCount === null ? "—" : String(userCount),
      note: "have signed in",
    },
  ];

  const groups = [
    { title: "Upcoming", rows: upcoming },
    { title: "Drafts", rows: drafts },
    { title: "Past and archived", rows: past },
  ].filter((group) => group.rows.length > 0);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {stats.map((s, i) => (
          <div
            key={s.label}
            className="sbox enter"
            style={{ "--d": `${40 + i * 40}ms` } as React.CSSProperties}
          >
            <p className="sbox-h">{s.label}</p>
            <p className="sbox-n tabular">{s.value}</p>
            <p className="sbox-s">{s.note}</p>
          </div>
        ))}
        <div
          className="sbox enter col-span-2 md:col-span-1"
          style={{ "--d": "200ms" } as React.CSSProperties}
        >
          <p className="sbox-h">Next event</p>
          {next ? (
            <>
              <p className="tabular truncate px-2.5 pb-1 pt-[15px] text-lg leading-none">
                {shortDate(next.start_at)}
              </p>
              <p className="sbox-s tabular pt-1.5">{timeOf(next.start_at)}</p>
            </>
          ) : (
            <>
              <p className="sbox-n">—</p>
              <p className="sbox-s">nothing scheduled</p>
            </>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="border-t border-hair pt-10">
          <p className="t-l">No events yet</p>
          <p className="mt-3 text-sm text-mut">
            Create your first event and it will show up here.
          </p>
          <Link href="/admin/events/new" className="btn-fill mt-7">
            New event
          </Link>
        </div>
      ) : (
        <div className="enter" style={{ "--d": "160ms" } as React.CSSProperties}>
          {groups.map((group) => (
            <section key={group.title} aria-label={group.title}>
              <h2 className="month flex justify-between">
                <span>{group.title}</span>
                <span className="tabular">{group.rows.length}</span>
              </h2>
              <ul>
                {group.rows.map((event) => (
                  <AdminEventRow key={event.id} event={event} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function StatusTag({ event }: { event: AdminEvent }) {
  if (event.status === "archived") return <span className="tag">Archived</span>;
  if (event.status === "draft") {
    return (
      <span className="tag">
        <i className="h-1.5 w-1.5 rounded-full bg-faint" aria-hidden="true" />
        Draft
      </span>
    );
  }
  if (event.ended) return <span className="tag">Ended</span>;
  return (
    <span className="tag text-ink">
      <i className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden="true" />
      Published
    </span>
  );
}

function AdminEventRow({ event }: { event: AdminEvent }) {
  const capacity = event.capacity;
  const pct = capacity
    ? Math.min(100, Math.round((event.registrations / capacity) * 100))
    : 0;
  const full = Boolean(capacity) && event.registrations >= (capacity ?? 0);
  const quiet = event.ended || event.status === "archived";

  return (
    <li className={cn("adm-row", quiet && "text-mut")}>
      <Stamp iso={event.start_at} />
      <Flyer event={event} className="fth" sizes="44px" />
      <div className="a-ti">
        <Link
          href={`/events/${event.slug}`}
          className="truncate text-[17px] leading-tight tracking-[-0.01em] transition-colors hover:text-link"
        >
          {event.title}
        </Link>
        <span className="truncate text-sm text-mut">
          {typeLabel(event.type)} · {timeOf(event.start_at)} · {placeOf(event)}
        </span>
      </div>
      <span className="a-ss">
        <StatusTag event={event} />
      </span>
      <span className="a-rg">
        <span className="sr-only">
          {capacity
            ? `${event.registrations} of ${capacity} seats taken`
            : `${event.registrations} registered`}
        </span>
        <span className="tabular text-sm" aria-hidden="true">
          {event.registrations}
          <span className="text-mut">
            {capacity ? ` / ${capacity} seats` : " registered"}
          </span>
        </span>
        {capacity ? (
          <span className="meter" aria-hidden="true">
            <i className={cn("animate-grow", full && "bg-full")} style={{ width: `${pct}%` }} />
          </span>
        ) : (
          <span className="text-xs text-faint" aria-hidden="true">
            No seat limit
          </span>
        )}
      </span>
      <span className="a-ac">
        <Link href={`/admin/events/${event.id}/registrants`}>Registrants</Link>
        {event.type === "onsite" && (
          <Link href={`/admin/events/${event.id}/scan`}>Scan</Link>
        )}
        <Link href={`/admin/events/${event.id}/edit`}>Edit</Link>
        <DeleteEventButton eventId={event.id} eventTitle={event.title} className="del" />
      </span>
    </li>
  );
}
