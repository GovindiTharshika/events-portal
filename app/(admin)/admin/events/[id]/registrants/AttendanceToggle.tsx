"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Check } from "lucide-react";
import { toggleAttendanceOnServer } from "./actions";

type Props = {
  registrationId: string;
  initialAttended: boolean;
};

export function AttendanceToggle({ registrationId, initialAttended }: Props) {
  const [attended, setAttended] = useState(initialAttended);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  useEffect(() => {
    setAttended(initialAttended);
  }, [initialAttended]);

  const onClick = () => {
    startTransition(async () => {
      try {
        await toggleAttendanceOnServer(registrationId, true);
        setAttended(true);
        router.refresh();
      } catch (error) {
        console.error("Failed to update attendance", error);
      }
    });
  };

  if (attended) {
    return (
      <span className="tag animate-pop text-ok">
        <Check className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
        Checked in
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={onClick}
      className="btn-line h-8 shrink-0 px-3 text-[13px]"
    >
      {isPending ? "Saving…" : "Mark attended"}
    </button>
  );
}
