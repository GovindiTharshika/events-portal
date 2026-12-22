"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { cancelRegistration } from "@/app/(public)/events/[slug]/actions";

type Props = {
  registrationId: string;
  eventTitle: string;
};

export function CancelRegistrationButton({
  registrationId,
  eventTitle,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const handleConfirmCancellation = () => {
    setError(null);
    startTransition(async () => {
      const result = await cancelRegistration(registrationId);

      if (result.ok) {
        setShowConfirmation(false);
        router.refresh();
        return;
      }

      setShowConfirmation(false);
      switch (result.error) {
        case "NOT_AUTHENTICATED":
          setError("Please log in to cancel this registration.");
          break;
        case "NOT_CANCELLABLE":
          setError("This registration is no longer active or cannot be cancelled.");
          break;
        default:
          setError("Unable to cancel your registration. Please try again.");
      }
    });
  };

  return (
    <>
      <button
        type="button"
        className="transition-colors hover:text-full"
        onClick={() => {
          setError(null);
          setShowConfirmation(true);
        }}
        disabled={isPending}
      >
        {isPending ? "Cancelling…" : "Cancel registration"}
      </button>
      {error && (
        <p className="w-full text-xs text-full" role="alert">
          {error}
        </p>
      )}
      {showConfirmation && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-registration-title"
          aria-describedby="cancel-registration-description"
          className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-[rgb(10_12_30/0.5)] p-4"
          onClick={() => {
            if (!isPending) setShowConfirmation(false);
          }}
        >
          <div
            className="relative w-full max-w-md animate-pop rounded-2xl border border-edge bg-panel p-6 text-ink"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5">
              <h2 id="cancel-registration-title" className="t-l">
                Cancel registration?
              </h2>
              <p
                id="cancel-registration-description"
                className="mt-3 text-sm text-mut"
              >
                Are you sure you want to cancel your registration for{" "}
                <span className="text-ink">{eventTitle}</span>? Your seat will
                be released for another student.
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                className="btn-line"
                onClick={() => setShowConfirmation(false)}
                disabled={isPending}
              >
                Keep registration
              </button>
              <button
                type="button"
                className="btn-fill border-full bg-full text-canvas hover:bg-full/90"
                onClick={handleConfirmCancellation}
                disabled={isPending}
              >
                {isPending ? "Cancelling…" : "Cancel registration"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
