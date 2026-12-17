"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Star } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { submitEventFeedback } from "./actions";

const MAX_FEEDBACK_COMMENT_LENGTH = 2000;

type Props = {
  eventId: string;
  eventTitle: string;
  initiallySubmitted: boolean;
  initialRating?: number | null;
};

const RATING_VALUES = [1, 2, 3, 4, 5] as const;

export function EventFeedbackButton({
  eventId,
  eventTitle,
  initiallySubmitted,
  initialRating = null,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [submitted, setSubmitted] = useState(initiallySubmitted);
  const [submittedRating, setSubmittedRating] = useState<number | null>(
    initialRating,
  );
  const [isOpen, setIsOpen] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);

  const titleId = useId();
  const descriptionId = useId();
  const commentId = useId();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPending) {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isPending]);

  if (submitted) {
    return (
      <div className="flex items-center gap-2 border-t px-4 py-3 text-xs font-medium text-emerald-600 dark:text-emerald-400">
        <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
        <span>
          Feedback submitted
          {submittedRating !== null ? ` (${submittedRating}/5)⭐` : ""}
        </span>
      </div>
    );
  }

  const activePreviewRating = hoveredRating ?? rating ?? 0;

  const openModal = () => {
    setError(null);
    setRating(null);
    setHoveredRating(null);
    setComment("");
    setIsOpen(true);
  };

  const closeModal = () => {
    if (isPending) return;
    setIsOpen(false);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (rating === null || rating < 1 || rating > 5) {
      setError("Please select a rating between 1 and 5.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await submitEventFeedback({
          eventId,
          rating,
          comment: comment.trim() ? comment : null,
        });

        if (result.ok) {
          setSubmitted(true);
          setSubmittedRating(result.feedback.rating);
          setIsOpen(false);
          router.refresh();
          return;
        }

        setError(result.message);
      } catch {
        setError("Unable to submit feedback right now. Please try again.");
      }
    });
  };

  return (
    <div className="flex flex-col items-start gap-2 border-t px-4 py-3">
      <Button
        type="button"
        variant="default"
        size="sm"
        onClick={openModal}
        disabled={isPending}
      >
        Leave Feedback
      </Button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={closeModal}
        >
          <div
            className="relative w-full max-w-md rounded-xl border bg-background p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5">
              <h2 id={titleId} className="text-xl font-bold">
                Leave Feedback
              </h2>
              <p
                id={descriptionId}
                className="mt-1.5 text-sm text-muted-foreground"
              >
                Rate your experience for{" "}
                <span className="font-medium text-foreground">
                  {eventTitle}
                </span>
                .
              </p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <Label>Rating (1 to 5 stars)</Label>
                <div
                  role="radiogroup"
                  aria-label="Event rating"
                  className="flex items-center gap-1.5"
                  onMouseLeave={() => setHoveredRating(null)}
                >
                  {RATING_VALUES.map((value) => {
                    const isFilled = value <= activePreviewRating;
                    const isSelected = rating === value;

                    return (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        aria-label={`${value} ${value === 1 ? "star" : "stars"}`}
                        disabled={isPending}
                        onMouseEnter={() => setHoveredRating(value)}
                        onClick={() => {
                          setRating(value);
                          setError(null);
                        }}
                        className={cn(
                          "rounded-md p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
                          isFilled
                            ? "text-amber-500"
                            : "text-muted-foreground/40 hover:text-amber-400",
                        )}
                      >
                        <Star
                          className={cn(
                            "size-7",
                            isFilled ? "fill-current" : "fill-none",
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                  <span className="ml-2 text-xs text-muted-foreground">
                    {rating !== null
                      ? `${rating} out of 5`
                      : "Select a rating"}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor={commentId}>Comments (optional)</Label>
                  <span className="text-xs text-muted-foreground">
                    {comment.length}/{MAX_FEEDBACK_COMMENT_LENGTH}
                  </span>
                </div>
                <textarea
                  id={commentId}
                  rows={4}
                  maxLength={MAX_FEEDBACK_COMMENT_LENGTH}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  disabled={isPending}
                  placeholder="Share what you enjoyed or what could be improved..."
                  className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>

              {error && (
                <p className="text-sm text-red-500" role="alert">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={closeModal}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Submitting..." : "Submit Feedback"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
