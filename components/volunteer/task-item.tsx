"use client";

import { ArrowRight, Check } from "lucide-react";

import type { TaskStatus } from "@/app/(volunteer)/tasks/actions";
import { cn } from "@/lib/utils";
import type { EventColor, TaskBoardItem } from "./task-types";

type TaskItemProps = {
  task: TaskBoardItem;
  variant: "card" | "row";
  isMine: boolean;
  isUpdating: boolean;
  eventColor?: EventColor;
  showEventBadge?: boolean;
  onAdvance: (taskId: string, nextStatus: "in_progress" | "done") => void;
};

function getInitials(label: string) {
  const cleaned = label.trim();
  if (!cleaned) return "?";
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function TaskStatusButton({
  status,
  isUpdating,
  onAdvance,
}: {
  status: TaskStatus;
  isUpdating: boolean;
  onAdvance: (nextStatus: "in_progress" | "done") => void;
}) {
  if (status === "todo") {
    return (
      <button
        type="button"
        disabled={isUpdating}
        onClick={() => onAdvance("in_progress")}
        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-muted/80 px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
      >
        {isUpdating ? "..." : "Start"}
        <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
      </button>
    );
  }

  if (status === "in_progress") {
    return (
      <button
        type="button"
        disabled={isUpdating}
        onClick={() => onAdvance("done")}
        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        <Check className="size-3" />
        {isUpdating ? "..." : "Done"}
      </button>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
      <Check className="size-3.5" />
      Done
    </span>
  );
}

export function TaskItem({
  task,
  variant,
  isMine,
  isUpdating,
  eventColor,
  showEventBadge = false,
  onAdvance,
}: TaskItemProps) {
  const isDone = task.status === "done";

  const metaControls = (
    <div className="flex items-center justify-between gap-3 sm:justify-end">
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          className={cn(
            "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
            isMine
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-foreground",
          )}
        >
          {getInitials(task.assigneeLabel)}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {isMine ? "You" : task.assigneeLabel}
        </span>
      </div>

      <TaskStatusButton
        status={task.status}
        isUpdating={isUpdating}
        onAdvance={(nextStatus) => onAdvance(task.id, nextStatus)}
      />
    </div>
  );

  if (variant === "row") {
    return (
      <div
        className={cn(
          "group flex flex-col gap-2.5 px-1 py-3 first:pt-2 last:pb-1 sm:flex-row sm:items-center sm:justify-between",
          isDone && "opacity-65",
        )}
      >
        <span
          className={cn(
            "break-words text-sm leading-snug",
            isDone
              ? "text-muted-foreground line-through"
              : "font-medium text-foreground",
          )}
        >
          {task.title}
        </span>
        {metaControls}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all hover:border-border hover:shadow-sm",
        isDone && "opacity-75",
      )}
    >
      <div className="space-y-1.5">
        <p
          className={cn(
            "break-words text-sm font-medium leading-snug",
            isDone && "text-muted-foreground line-through",
          )}
        >
          {task.title}
        </p>
        {showEventBadge && eventColor && (
          <span
            className={cn(
              "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium",
              eventColor.pill,
            )}
          >
            <span
              className={cn("size-1.5 shrink-0 rounded-full", eventColor.dot)}
            />
            <span className="truncate">{task.eventTitle}</span>
          </span>
        )}
      </div>

      {metaControls}
    </div>
  );
}
