"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";

import { registerForEvent, updateSecurityData } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { initialsOf } from "@/components/navbar";

type Props = {
  eventType: string;
  slug: string;
  isLoggedIn: boolean;
  initiallyRegistered: boolean;
  hasSecurityData: boolean;
  studentName?: string | null;
  studentId?: string | null;
};

export function EventRegistrationSection({
  eventType,
  slug,
  isLoggedIn,
  initiallyRegistered,
  hasSecurityData: initiallyHasSecurityData,
  studentName,
  studentId,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [registered, setRegistered] = useState(initiallyRegistered);
  const [hasSecurityData, setHasSecurityData] = useState(
    initiallyHasSecurityData,
  );
  const [error, setError] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [nicNumber, setNicNumber] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");

  // 1. Not signed in
  if (!isLoggedIn) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-[15px] text-muted-foreground">
          Sign in with your SLIIT account to get a ticket.
        </p>
        <Button
          size="lg"
          className="w-full"
          onClick={() =>
            router.push(`/auth/login?redirect=/events/${encodeURIComponent(slug)}`)
          }
        >
          Sign in to register
        </Button>
      </div>
    );
  }

  // 2. Already registered
  if (registered) {
    return (
      <div className="flex animate-pop flex-col gap-4">
        <div className="flex items-center gap-3 rounded-2xl bg-[#E9F5EC] p-4 text-seat-ok">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white">
            <Check className="h-5 w-5" strokeWidth={2.6} />
          </span>
          <span className="text-[15px] font-bold">You&apos;re registered</span>
        </div>
        {eventType === "industry_visit" && (
          <p className="text-sm text-[#8A4B0F]">
            Bring your physical NIC. It is checked at the company gate.
          </p>
        )}
        <Button asChild size="lg" variant="outline" className="w-full">
          <Link href="/my-events">View my ticket</Link>
        </Button>
      </div>
    );
  }

  const handleRegisterClick = () => {
    if (eventType === "industry_visit" && !hasSecurityData) {
      setShowModal(true);
    } else {
      onRegister();
    }
  };

  const onRegister = () => {
    setError(null);
    startTransition(async () => {
      if (eventType === "industry_visit" && !hasSecurityData) {
        if (!nicNumber.trim() || !phoneNumber.trim()) {
          setError("NIC and phone number are required for this visit.");
          return;
        }

        const updateResult = await updateSecurityData(nicNumber, phoneNumber);
        if (!updateResult.ok) {
          setError(
            updateResult.error === "INVALID_INPUT"
              ? "Enter a valid NIC (e.g. 991234567V or 12 digits) and phone number."
              : updateResult.error === "UPDATE_FAILED"
                ? "Couldn't save your details. Please try again."
                : (updateResult.error ?? "Authentication error."),
          );
          return;
        }
        setHasSecurityData(true);
        setShowModal(false);
      }

      const result = await registerForEvent(slug);

      if (result.ok) {
        setRegistered(true);
        return;
      }

      switch (result.error) {
        case "EVENT_FULL":
          setError("This event is already full.");
          break;
        case "ALREADY_REGISTERED":
          setRegistered(true);
          break;
        case "PREVIOUSLY_CANCELLED":
          setError(
            "This registration was cancelled. Please contact the event organizers if you need to register again.",
          );
          break;
        case "NOT_AUTHENTICATED":
          setError("Please sign in to register.");
          break;
        default:
          setError("Something went wrong. Please try again.");
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {studentName && (
        <div className="flex items-center gap-3 rounded-2xl bg-surface p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[13px] font-bold text-brand-ink">
            {initialsOf(studentName)}
          </span>
          <span className="flex min-w-0 flex-col">
            <b className="truncate text-[15px] text-brand-ink">{studentName}</b>
            {studentId && (
              <span className="tabular text-[13px] text-muted-foreground">
                {studentId}
              </span>
            )}
          </span>
        </div>
      )}

      <Button
        size="lg"
        onClick={handleRegisterClick}
        disabled={isPending}
        className="w-full"
      >
        {isPending ? "Registering…" : "Register"}
      </Button>
      <p className="text-center text-[13px] text-muted-foreground">
        {eventType === "industry_visit"
          ? "Your NIC is only shared with the company for this visit."
          : "Your QR ticket appears in My tickets right away."}
      </p>

      {error && !showModal && (
        <p role="alert" className="rounded-xl bg-[#FDECEC] px-3.5 py-2.5 text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="security-title"
          className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-brand-ink/45 sm:items-center sm:p-4"
          onClick={() => !isPending && setShowModal(false)}
        >
          <div
            className="w-full max-w-md animate-sheet rounded-t-[28px] bg-white p-6 pb-8 sm:animate-pop sm:rounded-[28px] sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-input sm:hidden" />
            <div className="mb-5 flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <h2
                  id="security-title"
                  className="text-[22px] font-extrabold tracking-[-0.03em] text-brand-ink"
                >
                  Gate pass details
                </h2>
                <p className="text-sm text-muted-foreground">
                  The company needs your NIC and phone number to let you in.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                className="press flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted"
                onClick={() => {
                  setShowModal(false);
                  setError(null);
                }}
                disabled={isPending}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              <div className="grid gap-2">
                <Label htmlFor="nic">NIC number</Label>
                <Input
                  id="nic"
                  placeholder="199912345678 or 991234567V"
                  value={nicNumber}
                  onChange={(e) => setNicNumber(e.target.value)}
                  disabled={isPending}
                  autoComplete="off"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  type="tel"
                  inputMode="tel"
                  placeholder="071 234 5678"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  disabled={isPending}
                />
              </div>
            </div>

            {error && (
              <p role="alert" className="mt-4 rounded-xl bg-[#FDECEC] px-3.5 py-2.5 text-sm font-medium text-destructive">
                {error}
              </p>
            )}

            <Button
              size="lg"
              onClick={onRegister}
              disabled={isPending}
              className="mt-6 w-full"
            >
              {isPending ? "Saving…" : "Confirm registration"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
