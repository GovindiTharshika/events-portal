"use client";

import { useEffect, useMemo, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { Download, ScanLine, Search } from "lucide-react";

import { BackLink } from "@/components/back-link";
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

  return (
    <>
      <div className="enter flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <BackLink href="/admin/events" label="All events" />
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <span className="h-2 w-2 animate-pulse-live rounded-full bg-brand-orange" />
            Live · {formatTimestamp(eventStartAt)}
          </span>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.04em] text-brand-ink md:text-[34px]">
            {eventTitle}
          </h1>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
          <button
            onClick={handleExportCSV}
            disabled={rows.length === 0}
            className="press inline-flex h-11 items-center justify-center gap-2 rounded-full border border-input bg-white px-5 text-[15px] font-semibold text-brand-ink disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
          {eventType === "onsite" && (
            <Link
              href={`/admin/events/${eventId}/scan`}
              className="press inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand px-5 text-[15px] font-bold text-white"
            >
              <ScanLine className="h-4 w-4" aria-hidden="true" />
              Open scanner
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-12 gap-y-4 rounded-[20px] bg-white px-5 py-5 md:px-6">
        <div className="flex flex-col gap-0.5">
          <span className="text-[13px] text-muted-foreground">{isVisit ? "Boarded" : "Checked in"}</span>
          <span className="tabular text-[34px] font-extrabold leading-none tracking-[-0.04em] text-brand-ink">
            {attendedCount}
            <span className="text-lg font-bold text-subtle"> / {registrantCount}</span>
          </span>
        </div>
        <div className="h-2.5 min-w-[160px] flex-1 overflow-hidden rounded-full bg-line">
          <div className="h-2.5 animate-grow rounded-full bg-seat-ok transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        <span className="tabular text-[15px] font-bold text-brand-ink">{pct}%</span>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-[20px] bg-white px-6 py-16 text-center">
          <p className="text-xl font-bold text-brand-ink">No registrations yet</p>
          <p className="mt-1 text-[15px] text-muted-foreground">New sign-ups appear here in real time.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <label className="relative block">
            <span className="sr-only">Search registrants</span>
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isVisit ? "Search name, email, NIC or phone" : "Search name or email"}
              className="h-12 w-full rounded-full border border-input bg-white pl-11 pr-4 text-base outline-none transition-[border-color,box-shadow] placeholder:text-subtle focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-brand-tint md:text-[15px]"
            />
          </label>

          {visibleRows.length === 0 ? (
            <p className="rounded-[20px] bg-white px-6 py-10 text-center text-[15px] text-muted-foreground">
              No one matches &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            <>
              {/* Phones: one card per person, check-in toggle within thumb reach */}
              <ul className="flex flex-col gap-2 md:hidden">
                {visibleRows.map((row) => (
                  <li key={row.id} className="flex items-center gap-3 rounded-[18px] bg-white p-4">
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate font-bold text-brand-ink">{row.full_name ?? "—"}</span>
                      <span className="truncate text-sm text-muted-foreground">{row.email ?? "—"}</span>
                      {isVisit && (
                        <span className="tabular truncate text-[13px] text-seat-low">
                          NIC {row.nic_number ?? "not provided"} · {row.phone_number ?? "no phone"}
                        </span>
                      )}
                      <span className="tabular text-[13px] text-subtle">
                        <span className="capitalize">{row.status}</span> · {formatTimestamp(row.created_at)}
                      </span>
                    </div>
                    <AttendanceToggle registrationId={row.id} initialAttended={row.attended} />
                  </li>
                ))}
              </ul>

              {/* Tablets and desktops: full table */}
              <div className="hidden overflow-hidden rounded-[20px] bg-white md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-[15px]">
                    <thead className="text-left text-[13px] text-muted-foreground">
                      <tr>
                        <th className="px-5 py-3 font-medium">Name</th>
                        <th className="px-5 py-3 font-medium">Email</th>
                        {isVisit && (
                          <>
                            <th className="px-5 py-3 font-medium text-seat-low">NIC</th>
                            <th className="px-5 py-3 font-medium text-seat-low">Phone</th>
                          </>
                        )}
                        <th className="px-5 py-3 font-medium">Registered</th>
                        <th className="px-5 py-3 font-medium">Status</th>
                        <th className="px-5 py-3 font-medium">{isVisit ? "Boarded bus" : "Attended"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRows.map((row) => (
                        <tr key={row.id} className="border-t border-line transition-colors hover:bg-[#FAFAFB]">
                          <td className="px-5 py-3 font-bold text-brand-ink">{row.full_name ?? "—"}</td>
                          <td className="px-5 py-3 text-sm text-muted-foreground">{row.email ?? "—"}</td>
                          {isVisit && (
                            <>
                              <td className="tabular px-5 py-3 text-sm">{row.nic_number ?? "Not provided"}</td>
                              <td className="tabular px-5 py-3 text-sm">{row.phone_number ?? "—"}</td>
                            </>
                          )}
                          <td className="tabular whitespace-nowrap px-5 py-3 text-sm text-muted-foreground">
                            {formatTimestamp(row.created_at)}
                          </td>
                          <td className="px-5 py-3 text-sm capitalize text-[#3B3F52]">{row.status}</td>
                          <td className="px-5 py-3">
                            <AttendanceToggle registrationId={row.id} initialAttended={row.attended} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
