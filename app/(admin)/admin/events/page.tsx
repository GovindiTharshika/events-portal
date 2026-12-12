import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";

import { requireAdmin } from "@/lib/auth/require-role";
import {
  type EventType,
  coverColors,
  shortDate,
  timeOf,
  typeLabel,
  upcomingOnly,
} from "@/lib/event-display";
import { cn } from "@/lib/utils";
import { DeleteEventButton } from "./shared/DeleteEventButton";

type EventQueryRow = {
  id: string;
  slug: string;
  title: string;
  type: EventType;
  start_at: string;
  status: "draft" | "published" | "archived";
  capacity: number | null;
  color_code: string | null;
  event_registrations: { id: string; status: string }[] | null;
};

const statusStyle: Record<EventQueryRow["status"], string> = {
  published: "bg-[#E9F5EC] text-seat-ok",
  draft: "bg-muted text-[#3B3F52]",
  archived: "bg-muted text-subtle",
};

// The heading renders instantly; the role check and data load stream in
// behind a Suspense boundary (required with Cache Components in Next.js 16).
export default function AdminEventsPage() {
  return (
    <>
      <div className="enter flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[32px] font-extrabold tracking-[-0.04em] text-brand-ink md:text-[36px]">
          Events
        </h1>
        <Link
          href="/admin/events/new"
          className="press hidden h-11 items-center gap-2 rounded-full bg-brand px-5 text-[15px] font-bold text-white md:inline-flex"
        >
          <Plus className="h-4 w-4" /> New event
        </Link>
      </div>

      <Suspense fallback={<AdminEventsSkeleton />}>
        <AdminEventsContent />
      </Suspense>
    </>
  );
}

function AdminEventsSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading events">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="skeleton h-[88px] rounded-[18px]" />
        ))}
      </div>
      <div className="skeleton h-[420px] rounded-[20px]" />
    </div>
  );
}

async function AdminEventsContent() {
  const { supabase } = await requireAdmin();

  const [{ data, error }, { count: userCount, error: userCountError }] =
    await Promise.all([
      supabase
        .from("events")
        .select(
          "id, slug, title, type, start_at, status, capacity, color_code, event_registrations ( id, status )",
        )
        .order("start_at", { ascending: false }),
      supabase.from("profiles").select("*", { count: "exact", head: true }),
    ]);

  if (error) {
    console.error("Error loading events for admin", error);
  }
  if (userCountError) {
    console.error("Error loading user count for admin", userCountError);
  }

  const rows = ((data ?? []) as EventQueryRow[]).map((event) => ({
    ...event,
    registrations: (event.event_registrations ?? []).filter(
      (r) => r.status === "registered",
    ).length,
  }));

  const published = rows.filter((r) => r.status === "published").length;
  const drafts = rows.filter((r) => r.status === "draft").length;
  const totalRegs = rows.reduce((sum, r) => sum + r.registrations, 0);
  const next = upcomingOnly(
    rows
      .filter((r) => r.status === "published")
      .map((r) => ({ ...r, end_at: null })),
  )[0];

  const stats = [
    { label: "Published", value: String(published) },
    { label: "Drafts", value: String(drafts) },
    { label: "Registrations", value: String(totalRegs) },
    {
      label: "Registered users",
      value: userCountError || userCount === null ? "—" : String(userCount),
    },
    {
      label: "Next event",
      value: next ? `${shortDate(next.start_at)}, ${timeOf(next.start_at)}` : "—",
      small: true,
    },
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {stats.map((s, i) => (
          <div
            key={s.label}
            className="enter flex flex-col gap-1.5 rounded-[18px] bg-white px-5 py-[18px]"
            style={{ "--d": `${60 + i * 50}ms` } as React.CSSProperties}
          >
            <span className="text-[13px] text-muted-foreground">{s.label}</span>
            <span
              className={cn(
                "tabular font-extrabold tracking-[-0.03em] text-brand-ink",
                s.small ? "mt-1.5 text-lg" : "text-[30px]",
              )}
            >
              {s.value}
            </span>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-[20px] bg-white px-6 py-16 text-center">
          <p className="text-xl font-bold text-brand-ink">No events yet</p>
          <p className="mt-1 text-[15px] text-muted-foreground">
            Create your first event to get started.
          </p>
        </div>
      ) : (
        <>
        {/* Phones: one card per event */}
        <ul className="flex flex-col gap-3 md:hidden">
          {rows.map((event) => {
            const pct = event.capacity
              ? Math.min(100, Math.round((event.registrations / event.capacity) * 100))
              : 0;
            return (
              <li key={event.id} className="flex flex-col gap-3 rounded-[20px] bg-white p-4">
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="h-11 w-11 shrink-0 rounded-[12px]"
                    style={{ backgroundColor: coverColors(event).bg }}
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <Link
                      href={`/events/${event.slug}`}
                      className="line-clamp-2 font-bold leading-snug text-brand-ink"
                    >
                      {event.title}
                    </Link>
                    <span className="tabular text-[13px] text-muted-foreground">
                      {typeLabel(event.type)} · {shortDate(event.start_at)}, {timeOf(event.start_at)}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold capitalize",
                      statusStyle[event.status],
                    )}
                  >
                    {event.status}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  {event.capacity ? (
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                      <div className="h-1.5 rounded-full bg-brand" style={{ width: `${pct}%` }} />
                    </div>
                  ) : (
                    <span className="flex-1 text-[13px] text-subtle">No seat limit</span>
                  )}
                  <span className="tabular text-sm font-semibold text-brand-ink">
                    {event.registrations}
                    {event.capacity != null ? ` / ${event.capacity}` : ""} registered
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  <Link
                    href={`/admin/events/${event.id}/registrants`}
                    className="press inline-flex h-10 items-center rounded-full bg-brand px-4 text-sm font-bold text-white"
                  >
                    Registrants
                  </Link>
                  {event.type === "onsite" && (
                    <Link
                      href={`/admin/events/${event.id}/scan`}
                      className="press inline-flex h-10 items-center rounded-full border border-input px-4 text-sm font-semibold text-brand-ink"
                    >
                      Scan
                    </Link>
                  )}
                  <Link
                    href={`/admin/events/${event.id}/edit`}
                    className="press inline-flex h-10 items-center rounded-full border border-input px-4 text-sm font-semibold text-brand-ink"
                  >
                    Edit
                  </Link>
                  <span className="ml-auto inline-flex h-10 items-center text-sm font-semibold">
                    <DeleteEventButton eventId={event.id} eventTitle={event.title} />
                  </span>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Tablets and desktops: table */}
        <div className="hidden overflow-hidden rounded-[20px] bg-white md:block">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-[15px]">
              <thead className="text-left text-[13px] text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Event</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Registered</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((event) => {
                  const pct = event.capacity
                    ? Math.min(100, Math.round((event.registrations / event.capacity) * 100))
                    : 0;
                  return (
                    <tr
                      key={event.id}
                      className="border-t border-line transition-colors hover:bg-[#FAFAFB]"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="h-10 w-10 shrink-0 rounded-[10px]"
                            style={{ backgroundColor: coverColors(event).bg }}
                          />
                          <span className="flex min-w-0 flex-col">
                            <Link
                              href={`/events/${event.slug}`}
                              className="truncate font-bold text-brand-ink hover:underline"
                            >
                              {event.title}
                            </Link>
                            <span className="text-[13px] text-muted-foreground">
                              {typeLabel(event.type)}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="tabular whitespace-nowrap px-5 py-3 text-[#3B3F52]">
                        {shortDate(event.start_at)} · {timeOf(event.start_at)}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-1 text-[13px] font-semibold capitalize",
                            statusStyle[event.status],
                          )}
                        >
                          {event.status}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          {event.capacity ? (
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-line">
                              <div
                                className="h-1.5 animate-grow rounded-full bg-brand"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          ) : null}
                          <span className="tabular text-sm">
                            {event.registrations}
                            {event.capacity != null ? ` / ${event.capacity}` : ""}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-4 text-sm font-semibold text-brand">
                          <Link href={`/admin/events/${event.id}/registrants`} className="hover:underline">
                            Registrants
                          </Link>
                          {event.type === "onsite" && (
                            <Link href={`/admin/events/${event.id}/scan`} className="hover:underline">
                              Scan
                            </Link>
                          )}
                          <Link href={`/admin/events/${event.id}/edit`} className="hover:underline">
                            Edit
                          </Link>
                          <DeleteEventButton eventId={event.id} eventTitle={event.title} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}
    </>
  );
}
