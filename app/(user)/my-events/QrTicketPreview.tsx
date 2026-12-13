"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { X } from "lucide-react";

type Props = {
  qrDataUrl: string;
  title: string;
  ticketCode: string;
  when: string;
};

/** A big QR on its own, easier for the door scanner to read. */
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
        className="transition-colors hover:text-ink"
        onClick={() => setOpen(true)}
      >
        Full-screen QR
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`QR ticket for ${title}`}
          className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-[rgb(10_12_30/0.5)] p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="flex w-full max-w-[380px] animate-pop flex-col items-center gap-4 rounded-2xl border border-edge bg-panel p-7 text-ink"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex w-full items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="t-l line-clamp-2">{title}</p>
                <span className="tabular text-sm text-mut">{when}</span>
              </div>
              <button
                type="button"
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hair2 transition-colors hover:border-edge"
                onClick={() => setOpen(false)}
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="rounded-xl bg-white p-3">
              <Image
                src={qrDataUrl}
                alt={`QR ticket for ${title}`}
                width={260}
                height={260}
                unoptimized
                className="h-[240px] w-[240px]"
              />
            </div>

            <p className="tabular text-base font-normal tracking-[0.12em]">{ticketCode}</p>
            <span className="text-xs text-mut">
              Show this at the door · turn your brightness up
            </span>
          </div>
        </div>
      )}
    </>
  );
}
