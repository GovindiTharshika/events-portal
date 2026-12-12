"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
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
    <div className="flex flex-col items-stretch gap-2">
      <Button
        type="button"
        variant="ghost"
        className="h-11 rounded-full text-[15px] font-semibold text-muted-foreground hover:text-destructive"
        onClick={() => {
          setError(null);
          setShowConfirmation(true);
        }}
        disabled={isPending}
      >
        Cancel registration
      </Button>
      {error && (
        <p className="text-xs text-red-500" role="alert">
          {error}
        </p>
      )}
      {showConfirmation && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-registration-title"
          aria-describedby="cancel-registration-description"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!isPending) setShowConfirmation(false);
          }}
        >
          <div
            className="relative w-full max-w-md rounded-xl border bg-background p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5">
              <h2
                id="cancel-registration-title"
                className="text-xl font-bold"
              >
                Cancel registration?
              </h2>
              <p
                id="cancel-registration-description"
                className="mt-2 text-sm text-muted-foreground"
              >
                Are you sure you want to cancel your registration for{" "}
                <span className="font-medium text-foreground">
                  {eventTitle}
                </span>
                ? Your seat will be released for another student.
              </p>
            </div>
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowConfirmation(false)}
                disabled={isPending}
              >
                Keep registration
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleConfirmCancellation}
                disabled={isPending}
              >
                {isPending ? "Cancelling..." : "Confirm cancellation"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
