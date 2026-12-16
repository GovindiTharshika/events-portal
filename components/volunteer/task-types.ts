import type { TaskStatus } from "@/app/(volunteer)/tasks/actions";

export type TaskBoardItem = {
  id: string;
  title: string;
  status: TaskStatus;
  eventId: string;
  eventTitle: string;
  assigneeId: string | null;
  assigneeLabel: string;
  createdAt: string;
};

export type TaskEventOption = {
  id: string;
  title: string;
};

export type TaskAssigneeOption = {
  id: string;
  label: string;
};

export type EventColor = {
  dot: string;
  pill: string;
  treeLine: string;
};

export const EVENT_COLORS: EventColor[] = [
  {
    dot: "bg-blue-500",
    pill: "border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-300",
    treeLine: "border-l-blue-500/40",
  },
  {
    dot: "bg-violet-500",
    pill: "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300",
    treeLine: "border-l-violet-500/40",
  },
  {
    dot: "bg-teal-500",
    pill: "border-teal-500/25 bg-teal-500/10 text-teal-700 dark:text-teal-300",
    treeLine: "border-l-teal-500/40",
  },
  {
    dot: "bg-rose-500",
    pill: "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300",
    treeLine: "border-l-rose-500/40",
  },
  {
    dot: "bg-orange-500",
    pill: "border-orange-500/25 bg-orange-500/10 text-orange-700 dark:text-orange-300",
    treeLine: "border-l-orange-500/40",
  },
  {
    dot: "bg-indigo-500",
    pill: "border-indigo-500/25 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
    treeLine: "border-l-indigo-500/40",
  },
  {
    dot: "bg-pink-500",
    pill: "border-pink-500/25 bg-pink-500/10 text-pink-700 dark:text-pink-300",
    treeLine: "border-l-pink-500/40",
  },
  {
    dot: "bg-cyan-500",
    pill: "border-cyan-500/25 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
    treeLine: "border-l-cyan-500/40",
  },
];

export const TASK_COLUMNS: {
  status: TaskStatus;
  title: string;
  dotClass: string;
  emptyText: string;
}[] = [
  {
    status: "todo",
    title: "To Do",
    dotClass: "bg-slate-400 dark:bg-slate-500",
    emptyText: "No tasks yet",
  },
  {
    status: "in_progress",
    title: "In Progress",
    dotClass: "bg-amber-500",
    emptyText: "Nothing in progress",
  },
  {
    status: "done",
    title: "Done",
    dotClass: "bg-emerald-500",
    emptyText: "No completed tasks",
  },
];

export const selectClassName =
  "flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";
