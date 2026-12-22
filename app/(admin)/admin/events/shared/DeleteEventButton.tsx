"use client";

import { useTransition } from "react";

import { cn } from "@/lib/utils";
import { deleteEventOnServer } from "./actions";

export function DeleteEventButton({
  eventId,
  eventTitle,
  className,
}: {
  eventId: string;
  eventTitle: string;
  className?: string;
}) {
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    if (confirm(`Are you sure you want to delete the event "${eventTitle}"?\nThis action cannot be undone.`)) {
      startTransition(async () => {
        try {
          await deleteEventOnServer(eventId);
        } catch (error) {
          console.error(error);
          alert("Failed to delete event.");
        }
      });
    }
  };

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={isPending}
      aria-label={`Delete ${eventTitle}`}
      className={cn(
        "text-full transition-opacity hover:opacity-75 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    >
      {isPending ? "Deleting…" : "Delete"}
    </button>
  );
}
