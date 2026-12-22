"use client";

import { useState } from "react";
import { ChevronRight, RotateCw } from "lucide-react";

import { BackLink } from "@/components/back-link";
import { BrandMark } from "@/components/brand-mark";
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

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Colombo",
});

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
    <div className="flex min-h-svh flex-col bg-surface">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center px-4">
          <BrandMark href="/volunteer" label="Self check-in" />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 pb-16 pt-4 md:pt-8">
        <BackLink href="/volunteer" label="Door check-in" />
        <div className="enter flex flex-col gap-1.5">
          <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.04em] text-brand-ink md:text-[40px]">
            Self-service check-in
          </h1>
          <p className="text-[17px] text-muted-foreground">
            Pick today&apos;s event. Students then scan their own QR ticket at this screen.
          </p>
        </div>

        {loadError ? (
          <div
            role="alert"
            className="animate-pop flex flex-col items-start gap-3 rounded-[20px] bg-[#FDECEC] p-5 text-[#8A1C1C]"
          >
            <p className="text-[15px] font-semibold">Today&apos;s events couldn&apos;t be loaded.</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="press inline-flex h-11 items-center gap-2 rounded-full bg-brand-ink px-5 text-[15px] font-bold text-white"
            >
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : events.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {events.map((event, i) => (
              <li key={event.id} className="enter" style={{ "--d": `${60 + i * 60}ms` } as React.CSSProperties}>
                <button
                  type="button"
                  onClick={() => setSelectedEventId(event.id)}
                  className="card-lift flex w-full items-center gap-4 rounded-[20px] bg-white p-5 text-left"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-lg font-bold leading-snug text-brand-ink">{event.title}</span>
                    <span className="tabular text-sm text-muted-foreground">
                      Starts {timeFormatter.format(new Date(event.start_at))}
                    </span>
                  </span>
                  <span className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full bg-brand px-4 text-[15px] font-bold text-white">
                    Start
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-[20px] bg-white px-6 py-14 text-center">
            <p className="text-xl font-bold text-brand-ink">No onsite events today</p>
            <p className="mt-1 text-[15px] text-muted-foreground">
              Published onsite events happening today will appear here.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
