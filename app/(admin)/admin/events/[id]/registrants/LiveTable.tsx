"use client";

import { useEffect, useMemo, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { Download, ScanLine, Search } from "lucide-react";

import { BackLink } from "@/components/back-link";
import { timeOf } from "@/lib/event-display";
import { AttendanceToggle } from "./AttendanceToggle";

type LiveRegistrantRow = {
  id: string;
  user_id: string;
  created_at: string;
  status: string;
  attended: boolean;
  full_name: string | null;
  email: string | null;
  nic_number: string | null;
  phone_number: string | null;
};

type Props = {
  eventId: string;
  eventType: string;
  eventTitle: string;
  eventStartAt: string;
  initialRows: LiveRegistrantRow[];
};

/** For the CSV export: plain ASCII that spreadsheets read as a date. */
function formatTimestamp(iso: string) {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Colombo",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

const dayFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Colombo",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** On screen: "18 Dec 2026 · 2:00 pm" (no commas, which sit wide in tabular figures). */
function displayTimestamp(iso: string) {
  return `${dayFmt.format(new Date(iso))} · ${timeOf(iso)}`;
}

function StatusTag({ status }: { status: string }) {
  return (
    <span className={status === "registered" ? "tag text-ink" : "tag"}>
      <span className="capitalize">{status}</span>
    </span>
  );
}

export function LiveTable({
  eventId,
  eventType,
  eventTitle,
  eventStartAt,
  initialRows,
}: Props) {
  const [rows, setRows] = useState<LiveRegistrantRow[]>(initialRows);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setRows(initialRows);
  }, [initialRows]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`registrants-${eventId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "event_registrations",
          filter: `event_id=eq.${eventId}`,
        },
        (payload) => {
          const next = payload.new as {
            id?: unknown;
            attended?: unknown;
            status?: unknown;
          };

          if (typeof next.id !== "string") {
            return;
          }

          setRows((prevRows) =>
            prevRows.map((row) =>
              row.id === next.id
                ? {
                    ...row,
                    attended:
                      typeof next.attended === "boolean"
                        ? next.attended
                        : row.attended,
                    status:
                      typeof next.status === "string"
                        ? next.status
                        : row.status,
                  }
                : row,
            ),
          );
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [eventId]);

  const registrantCount = rows.length;
  const attendedCount = useMemo(
    () => rows.filter((row) => row.attended).length,
    [rows],
  );

  const handleExportCSV = () => {
    // 1. Build the Headers
    const headers = ["Name", "Email"];
    if (eventType === "industry_visit") {
      headers.push("NIC Number", "Phone");
    }
    headers.push(
      "Registered At",
      "Status",
      eventType === "industry_visit" ? "Boarded" : "Attended",
    );

    // 2. Map the data into CSV rows
    const csvRows = [headers.join(",")];

    rows.forEach((row) => {
      // We wrap text in quotes so names with commas don't break the spreadsheet
      const rowData = [`"${row.full_name ?? ""}"`, `"${row.email ?? ""}"`];

      if (eventType === "industry_visit") {
        rowData.push(
          `"${row.nic_number ?? ""}"`,
          `"${row.phone_number ?? ""}"`,
        );
      }

      rowData.push(
        `"${formatTimestamp(row.created_at)}"`,
        `"${row.status}"`,
        `"${row.attended ? "Yes" : "No"}"`,
      );

      csvRows.push(rowData.join(","));
    });

    // 3. Create the file and trigger the download automatically
    const csvString = csvRows.join("\n");
    const blob = new Blob([csvString], { type: "text/csv" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.setAttribute("href", url);
    a.setAttribute(
      "download",
      `${eventTitle.replace(/[^a-zA-Z0-9]/g, "_")}_Manifest.csv`,
    );
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const isVisit = eventType === "industry_visit";
  const needle = query.trim().toLowerCase();
  const visibleRows = needle
    ? rows.filter((row) =>
        [row.full_name, row.email, row.nic_number, row.phone_number].some(
          (value) => value?.toLowerCase().includes(needle),
        ),
      )
    : rows;
  const pct = registrantCount ? Math.round((attendedCount / registrantCount) * 100) : 0;
  const attendedLabel = isVisit ? "Boarded" : "Checked in";

  return (
    <>
      <div>
        <BackLink href="/admin/events" label="All events" />
        <p className="eyebrow mt-6">
          Registrants · <span className="tabular">{displayTimestamp(eventStartAt)}</span>
        </p>
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <h1 className="t-xl balance max-w-[20em]">{eventTitle}</h1>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={rows.length === 0}
              className="btn-line"
            >
              <Download className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Export CSV
            </button>
            {eventType === "onsite" && (
              <Link href={`/admin/events/${eventId}/scan`} className="btn-fill">
                <ScanLine className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                Open scanner
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="grid max-w-[620px] grid-cols-3 gap-3">
          <div className="sbox">
            <p className="sbox-h">Registered</p>
            <p className="sbox-n tabular">{registrantCount}</p>
            <p className="sbox-s">sign-ups</p>
          </div>
          <div className="sbox">
            <p className="sbox-h">{attendedLabel}</p>
            <p className="sbox-n tabular">{attendedCount}</p>
            <p className="sbox-s tabular">of {registrantCount}</p>
          </div>
          <div className="sbox">
            <p className="sbox-h">Turnout</p>
            <p className="sbox-n tabular">{pct}%</p>
            <p className="sbox-s">so far</p>
          </div>
        </div>
        <span className="meter max-w-[620px]" aria-hidden="true">
          <i className="bg-ok" style={{ width: `${pct}%` }} />
        </span>
        <p className="flex items-center gap-2.5 text-xs text-mut">
          <span className="live-dot" aria-hidden="true" />
          Updates live as people check in
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="border-t border-hair pt-10">
          <p className="t-l">No registrations yet</p>
          <p className="mt-3 text-sm text-mut">
            New sign-ups appear here in real time.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="relative block w-full sm:max-w-[380px]">
              <span className="sr-only">Search registrants</span>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isVisit ? "Search name, email, NIC or phone" : "Search name or email"}
                className="inp h-[40px] pl-10 md:text-sm"
              />
            </label>
            <p className="tabular text-xs text-mut" aria-live="polite">
              {needle ? `${visibleRows.length} of ${rows.length}` : `${rows.length} people`}
            </p>
          </div>

          {visibleRows.length === 0 ? (
            <p className="border-t border-hair pt-8 text-sm text-mut">
              No one matches &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            <>
              {/* Phones: one line per person, check-in button within thumb reach */}
              <ul className="border-t border-hair md:hidden">
                {visibleRows.map((row) => (
                  <li key={row.id} className="flex items-center gap-4 border-b border-hair py-4">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="truncate font-normal">{row.full_name ?? "—"}</span>
                      <span className="truncate text-sm text-mut">{row.email ?? "—"}</span>
                      {isVisit && (
                        <span className="tabular truncate text-xs text-mut">
                          NIC {row.nic_number ?? "not provided"} · {row.phone_number ?? "no phone"}
                        </span>
                      )}
                      <span className="tabular text-xs text-faint">
                        <span className="capitalize">{row.status}</span> · {displayTimestamp(row.created_at)}
                      </span>
                    </div>
                    <AttendanceToggle registrationId={row.id} initialAttended={row.attended} />
                  </li>
                ))}
              </ul>

              {/* Tablets and desktops: full table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="adm-table min-w-[760px]">
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Email</th>
                      {isVisit && (
                        <>
                          <th scope="col">NIC</th>
                          <th scope="col">Phone</th>
                        </>
                      )}
                      <th scope="col">Registered</th>
                      <th scope="col">Status</th>
                      <th scope="col">{isVisit ? "Boarded bus" : "Attended"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((row) => (
                      <tr key={row.id}>
                        <td className="font-normal">{row.full_name ?? "—"}</td>
                        <td className="text-mut">{row.email ?? "—"}</td>
                        {isVisit && (
                          <>
                            <td className="tabular">{row.nic_number ?? "Not provided"}</td>
                            <td className="tabular">{row.phone_number ?? "—"}</td>
                          </>
                        )}
                        <td className="tabular whitespace-nowrap text-mut">
                          {displayTimestamp(row.created_at)}
                        </td>
                        <td>
                          <StatusTag status={row.status} />
                        </td>
                        <td>
                          <AttendanceToggle registrationId={row.id} initialAttended={row.attended} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
