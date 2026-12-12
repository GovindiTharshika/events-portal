"use client";

import { useState } from "react";

import QRScanner from "@/components/QRScanner";

type KioskEvent = {
  id: string;
  title: string;
  start_at: string;
};

type KioskPageProps = {
  events: KioskEvent[];
  loadError?: boolean;
};

export default function KioskPage({ events, loadError = false }: KioskPageProps) {
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const selectedEvent = events.find((event) => event.id === selectedEventId);

  if (selectedEvent) {
    return (
      <QRScanner
        key={selectedEvent.id}
        eventId={selectedEvent.id}
        eventTitle={selectedEvent.title}
        mode="kiosk"
        onChangeEvent={() => setSelectedEventId(null)}
      />
    );
  }

  return (
    <main className="flex min-h-[100svh] flex-col items-center justify-center bg-slate-950 p-6 text-white">
      <div className="w-full max-w-2xl">
        <h1 className="text-3xl font-bold">Self-service check-in</h1>
        <p className="mt-2 text-slate-300">
          Select today&apos;s event to start scanning tickets.
        </p>

        {loadError ? (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-red-400/40 bg-red-950 p-5"
          >
            <p>Events could not be loaded. Please try again.</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-white px-4 py-2 font-semibold text-slate-950"
            >
              Retry
            </button>
          </div>
        ) : events.length > 0 ? (
          <div className="mt-6 grid gap-3">
            {events.map((event) => (
              <button
                key={event.id}
                type="button"
                onClick={() => setSelectedEventId(event.id)}
                className="rounded-xl border border-slate-700 bg-slate-900 p-5 text-left transition hover:border-orange-400 hover:bg-slate-800"
              >
                <span className="block text-lg font-semibold">
                  {event.title}
                </span>
                <span className="mt-1 block text-sm text-slate-300">
                  {new Date(event.start_at).toLocaleString()}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-xl border border-slate-700 bg-slate-900 p-5 text-slate-300">
            No published onsite events are scheduled for today.
          </p>
        )}
      </div>
    </main>
  );
}
