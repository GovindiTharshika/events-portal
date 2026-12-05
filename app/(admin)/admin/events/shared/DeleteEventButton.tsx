"use client";

import { useTransition } from "react";
import { deleteEventOnServer } from "./actions";

export function DeleteEventButton({ eventId, eventTitle }: { eventId: string; eventTitle: string }) {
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
      onClick={handleDelete}
      disabled={isPending}
      className="text-sm font-semibold text-destructive underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
    >
      {isPending ? "Deleting..." : "Delete"}
    </button>
  );
}