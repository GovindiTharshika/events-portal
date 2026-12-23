"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";

import { Flyer } from "@/components/event-card";
import { gsap, motionOK } from "@/lib/gsap";
import { type EventSummary, typeLabel } from "@/lib/event-display";
import { CancelRegistrationButton } from "./CancelRegistrationButton";
import { EventFeedbackButton } from "./EventFeedbackButton";
import { QrTicketPreview } from "./QrTicketPreview";

export type Ticket = {
  id: string;
  code: string;
  qrDataUrl: string;
  past: boolean;
  calendarUrl: string;
  date: string;
  time: string;
  place: string;
  event: EventSummary & { meeting_url: string | null };
  /** Post-event feedback (attended, ended events only). */
  submittedRating: number | null;
  hasSubmittedFeedback: boolean;
  showFeedbackAction: boolean;
};

export function TicketList({
  upcoming,
  past,
}: {
  upcoming: Ticket[];
  past: Ticket[];
}) {
  const [when, setWhen] = useState<"upcoming" | "past">(
    upcoming.length === 0 && past.length > 0 ? "past" : "upcoming",
  );
  const list = when === "past" ? past : upcoming;

  return (
    <>
      <div className="seg enter mt-7" role="group" aria-label="Show" style={{ "--d": "160ms" } as React.CSSProperties}>
        <button
          type="button"
          aria-pressed={when === "upcoming"}
          onClick={() => setWhen("upcoming")}
        >
          Upcoming <span className="tabular ml-1 opacity-60">{upcoming.length}</span>
        </button>
        <button
          type="button"
          aria-pressed={when === "past"}
          onClick={() => setWhen("past")}
        >
          Past <span className="tabular ml-1 opacity-60">{past.length}</span>
        </button>
      </div>

      <div className="mt-12 grid max-w-[760px] gap-10 pb-24">
        {list.length === 0 ? (
          <p className="text-sm text-mut">
            {when === "past" ? "No past tickets yet." : "No upcoming tickets."}{" "}
            <Link href="/events" className="lnk">
              Browse events
            </Link>
          </p>
        ) : (
          list.map((ticket, i) => (
            <div
              key={ticket.id}
              className="enter"
              style={{ "--d": `${Math.min(i, 6) * 70}ms` } as React.CSSProperties}
            >
              <FlipTicket ticket={ticket} />
              <div className="mt-3.5 flex flex-wrap items-center gap-x-6 gap-y-2 px-1 text-sm text-mut">
                <Link
                  href={`/events/${ticket.event.slug}`}
                  className="transition-colors hover:text-ink"
                >
                  Event details
                </Link>
                {ticket.past && ticket.showFeedbackAction && (
                  <EventFeedbackButton
                    eventId={ticket.event.id}
                    eventTitle={ticket.event.title}
                    initiallySubmitted={ticket.hasSubmittedFeedback}
                    initialRating={ticket.submittedRating}
                  />
                )}
                {!ticket.past && (
                  <>
                    <a
                      href={ticket.calendarUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="transition-colors hover:text-ink"
                    >
                      Add to calendar
                    </a>
                    {ticket.event.type === "onsite" && (
                      <QrTicketPreview
                        qrDataUrl={ticket.qrDataUrl}
                        title={ticket.event.title}
                        ticketCode={ticket.code}
                        when={`${ticket.date} · ${ticket.time}`}
                      />
                    )}
                    <CancelRegistrationButton
                      registrationId={ticket.id}
                      eventTitle={ticket.event.title}
                    />
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}

/** A ticket you can turn over: the event on the front, the way in on the back. */
function FlipTicket({ ticket }: { ticket: Ticket }) {
  const { event } = ticket;
  const [flipped, setFlipped] = useState(false);
  const inner = useRef<HTMLDivElement>(null);
  const frontBtn = useRef<HTMLButtonElement>(null);
  const backBtn = useRef<HTMLButtonElement>(null);

  const isVisit = event.type === "industry_visit";
  const isOnline = event.type === "virtual";
  const backLabel = isVisit ? "Boarding pass" : isOnline ? "Joining link" : "Show QR";

  const flip = () => {
    const on = !flipped;
    setFlipped(on);
    const el = inner.current;
    if (el) {
      if (motionOK()) {
        gsap.to(el, {
          rotationY: on ? 180 : 0,
          duration: 0.9,
          ease: "power3.inOut",
          overwrite: "auto",
        });
        gsap.fromTo(
          el,
          { scale: 1 },
          { scale: 0.965, duration: 0.45, ease: "power2.out", yoyo: true, repeat: 1 },
        );
      } else {
        gsap.set(el, { rotationY: on ? 180 : 0 });
      }
    }
    window.setTimeout(() => {
      (on ? backBtn : frontBtn).current?.focus({ preventScroll: true });
    }, 60);
  };

  return (
    <article
      className={ticket.past ? "tk past" : "tk"}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a, button")) return;
        flip();
      }}
    >
      <div ref={inner} className="tk-in">
        <section className="tk-f front" aria-label={`Ticket for ${event.title}`} inert={flipped}>
          <Flyer event={event} className="tk-fl" sizes="118px" />
          <div className="tk-main">
            <p className="text-xs text-mut">SESC Events · {typeLabel(event.type)}</p>
            <h2 className="tk-t">{event.title}</h2>
            <dl className="tk-dl">
              <div>
                <dt>Date</dt>
                <dd className="tabular">{ticket.date}</dd>
              </div>
              <div>
                <dt>Time</dt>
                <dd className="tabular">{ticket.time}</dd>
              </div>
              <div>
                <dt>{isOnline ? "Where" : "Venue"}</dt>
                <dd>{ticket.place}</dd>
              </div>
            </dl>
          </div>
          <div className="tk-stub">
            <div>
              <p className="text-xs text-mut">
                {ticket.past ? "Ended" : isVisit ? "Bus pass" : "Admit one"}
              </p>
              <p className="tk-no tabular">{ticket.code}</p>
            </div>
            <button ref={frontBtn} type="button" className="tk-btn" onClick={flip}>
              {backLabel} <span aria-hidden="true">↻</span>
            </button>
          </div>
        </section>

        <section className="tk-f back" aria-label={`${backLabel} for ${event.title}`} inert={!flipped}>
          <div className="tk-main tk-qr">
            {isVisit ? (
              <div>
                <p className="mb-2 font-normal">Bus boarding pass</p>
                <p className="text-xs text-mut">
                  {ticket.past
                    ? "This visit has ended."
                    : "Bring your physical NIC. It is checked when you board and at the company gate."}
                </p>
                <p className="tabular mt-2 text-xs text-mut">{ticket.code}</p>
              </div>
            ) : isOnline ? (
              <div className="min-w-0">
                <p className="mb-2 font-normal">{event.title}</p>
                {event.meeting_url && !ticket.past ? (
                  <a
                    href={event.meeting_url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-fill h-9 px-4"
                  >
                    Join session
                  </a>
                ) : (
                  <p className="text-xs text-mut">
                    {ticket.past
                      ? "This session has ended."
                      : "The joining link will appear here before the session starts."}
                  </p>
                )}
                <p className="tabular mt-2 text-xs text-mut">{ticket.code}</p>
              </div>
            ) : (
              <>
                <span className={ticket.past ? "qr used" : "qr"}>
                  <Image
                    src={ticket.qrDataUrl}
                    alt={`QR code for ${event.title}`}
                    width={120}
                    height={120}
                    unoptimized
                  />
                </span>
                <div className="min-w-0">
                  <p className="mb-2 font-normal">{event.title}</p>
                  <p className="text-xs text-mut">
                    {ticket.past
                      ? "This event has ended."
                      : "Show this code at the door. It can be scanned once."}
                  </p>
                  <p className="tabular mt-2 text-xs text-mut">{ticket.code}</p>
                </div>
              </>
            )}
          </div>
          <div className="tk-stub">
            <p className="tabular text-xs text-mut">
              {ticket.date} · {ticket.time}
            </p>
            <button ref={backBtn} type="button" className="tk-btn" onClick={flip}>
              Flip back <span aria-hidden="true">↺</span>
            </button>
          </div>
        </section>
      </div>
    </article>
  );
}
