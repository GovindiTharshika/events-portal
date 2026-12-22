"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";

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
      <span className="tabular text-ok">
        Feedback sent
        {submittedRating !== null ? ` · ${submittedRating}/5` : ""}
      </span>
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
    <>
      <button
        type="button"
        className="transition-colors hover:text-ink"
        onClick={openModal}
        disabled={isPending}
      >
        Leave feedback
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-[rgb(10_12_30/0.5)] p-4"
          onClick={closeModal}
        >
          <div
            className="relative w-full max-w-md animate-pop rounded-2xl border border-edge bg-panel p-6 text-ink"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5">
              <h2 id={titleId} className="t-l">
                Leave feedback
              </h2>
              <p id={descriptionId} className="mt-3 text-sm text-mut">
                Rate your experience for{" "}
                <span className="text-ink">
                  {eventTitle}
                </span>
                .
              </p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <p className="text-sm">Rating (1 to 5 stars)</p>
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
                          "rounded-md p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ind disabled:pointer-events-none disabled:opacity-50",
                          isFilled ? "text-low" : "text-faint hover:text-low",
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
                  <span className="ml-2 text-xs text-mut">
                    {rating !== null
                      ? `${rating} out of 5`
                      : "Select a rating"}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={commentId} className="text-sm">
                    Comments (optional)
                  </label>
                  <span className="tabular text-xs text-mut">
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
                  className="inp h-auto w-full py-2.5 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>

              {error && (
                <p className="text-sm text-full" role="alert">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  className="btn-line"
                  onClick={closeModal}
                  disabled={isPending}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-fill" disabled={isPending}>
                  {isPending ? "Submitting…" : "Submit feedback"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
