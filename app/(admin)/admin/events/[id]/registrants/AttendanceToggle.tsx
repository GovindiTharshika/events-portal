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
      <span className="inline-flex animate-pop items-center gap-1.5 rounded-full bg-[#E9F5EC] px-3 py-1.5 text-[13px] font-bold text-seat-ok">
        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
        Checked in
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={onClick}
      className="press inline-flex h-10 items-center rounded-full border border-input bg-white px-4 text-[13px] font-semibold text-brand-ink hover:border-brand-ink disabled:opacity-60"
    >
      {isPending ? "Saving…" : "Mark attended"}
    </button>
  );
}
