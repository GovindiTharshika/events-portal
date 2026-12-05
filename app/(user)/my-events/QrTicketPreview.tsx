"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { QrCode, X } from "lucide-react";

type Props = {
  qrDataUrl: string;
  title: string;
  ticketCode: string;
  when: string;
};

export function QrTicketPreview({ qrDataUrl, title, ticketCode, when }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="press inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-5 text-[15px] font-bold text-white"
        onClick={() => setOpen(true)}
      >
        <QrCode className="h-4 w-4" aria-hidden="true" />
        Show QR
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`QR ticket for ${title}`}
          className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-brand-ink/50 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="flex w-full max-w-[380px] animate-pop flex-col items-center gap-4 rounded-[28px] bg-white p-7 shadow-[0_30px_60px_rgba(17,19,34,.3)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex w-full items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <b className="line-clamp-2 text-xl tracking-[-0.03em] text-brand-ink">
                  {title}
                </b>
                <span className="tabular text-sm text-muted-foreground">
                  {when}
                </span>
              </div>
              <button
                type="button"
                aria-label="Close"
                className="press flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted"
                onClick={() => setOpen(false)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-[20px] bg-surface p-4">
              <Image
                src={qrDataUrl}
                alt={`QR ticket for ${title}`}
                width={260}
                height={260}
                className="h-[240px] w-[240px] rounded-lg bg-white"
              />
            </div>

            <b className="tabular text-lg tracking-[0.12em] text-brand-ink">
              {ticketCode}
            </b>
            <span className="text-[13px] text-muted-foreground">
              Show this at the door · turn your brightness up
            </span>
          </div>
        </div>
      )}
    </>
  );
}
