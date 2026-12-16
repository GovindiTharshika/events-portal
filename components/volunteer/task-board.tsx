"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  ListTree,
  Plus,
  Search,
  X,
} from "lucide-react";

import {
  advanceTaskStatusAction,
  createTaskAction,
  type TaskStatus,
} from "@/app/(volunteer)/tasks/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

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

type TaskBoardProps = {
  tasks: TaskBoardItem[];
  events: TaskEventOption[];
  assignees: TaskAssigneeOption[];
  currentUserId: string;
  loadError?: boolean;
};

const INITIAL_LIMIT = 8;

const EVENT_COLORS = [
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

const COLUMNS: {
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

const selectClassName =
  "flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

function getInitials(label: string) {
  const cleaned = label.trim();
  if (!cleaned) return "?";
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function TaskBoard({
  tasks,
  events,
  assignees,
  currentUserId,
  loadError = false,
}: TaskBoardProps) {
  const router = useRouter();
  const [isCreating, startCreateTransition] = useTransition();
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [eventId, setEventId] = useState(events[0]?.id ?? "");
  const [assigneeId, setAssigneeId] = useState(assignees[0]?.id ?? "");
  const [modalError, setModalError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    loadError ? "Could not load tasks. Please refresh." : null,
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEvent, setSelectedEvent] = useState("all");
  const [onlyMine, setOnlyMine] = useState(false);
  const [viewMode, setViewMode] = useState<"board" | "tree">("tree");
  const [collapsedEvents, setCollapsedEvents] = useState<
    Record<string, boolean>
  >({});
  const [mobileTab, setMobileTab] = useState<TaskStatus>("todo");
  const [limits, setLimits] = useState<Record<TaskStatus, number>>({
    todo: INITIAL_LIMIT,
    in_progress: INITIAL_LIMIT,
    done: INITIAL_LIMIT,
  });

  useEffect(() => {
    if (!isModalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isCreating) setIsModalOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isModalOpen, isCreating]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (selectedEvent !== "all" && task.eventId !== selectedEvent) {
        return false;
      }
      if (onlyMine && task.assigneeId !== currentUserId) {
        return false;
      }
      if (
        q &&
        !task.title.toLowerCase().includes(q) &&
        !task.assigneeLabel.toLowerCase().includes(q) &&
        !task.eventTitle.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, searchQuery, selectedEvent, onlyMine, currentUserId]);

  const eventColorMap = useMemo(() => {
    const map = new Map<string, (typeof EVENT_COLORS)[number]>();
    events.forEach((ev, index) => {
      map.set(ev.id, EVENT_COLORS[index % EVENT_COLORS.length]);
    });
    return map;
  }, [events]);

  const treeGroups = useMemo(() => {
    const statusOrder: Record<TaskStatus, number> = {
      todo: 0,
      in_progress: 1,
      done: 2,
    };

    const groups = new Map<
      string,
      { eventId: string; eventTitle: string; items: TaskBoardItem[] }
    >();
    for (const task of filteredTasks) {
      const existing = groups.get(task.eventId);
      if (existing) {
        existing.items.push(task);
      } else {
        groups.set(task.eventId, {
          eventId: task.eventId,
          eventTitle: task.eventTitle,
          items: [task],
        });
      }
    }

    return Array.from(groups.values()).map((group) => ({
      ...group,
      items: [...group.items].sort(
        (a, b) => statusOrder[a.status] - statusOrder[b.status],
      ),
    }));
  }, [filteredTasks]);

  function toggleEventBranch(id: string) {
    setCollapsedEvents((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function openModal() {
    setModalError(null);
    if (selectedEvent !== "all") {
      setEventId(selectedEvent);
    } else if (!eventId && events[0]?.id) {
      setEventId(events[0].id);
    }
    setIsModalOpen(true);
  }

  function closeModal() {
    if (isCreating) return;
    setModalError(null);
    setIsModalOpen(false);
  }

  function handleCreateTask(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setModalError(null);
    setErrorMessage(null);

    if (!title.trim()) {
      setModalError("Please enter a task title.");
      return;
    }
    if (!eventId) {
      setModalError("Please select an event.");
      return;
    }
    if (!assigneeId) {
      setModalError("Please select an assignee.");
      return;
    }

    startCreateTransition(async () => {
      const result = await createTaskAction({
        title: title.trim(),
        eventId,
        assigneeId,
      });

      if (!result.success) {
        setModalError(result.error);
        return;
      }

      setTitle("");
      setIsModalOpen(false);
      router.refresh();
    });
  }

  async function handleAdvance(
    taskId: string,
    nextStatus: "in_progress" | "done",
  ) {
    setErrorMessage(null);
    setUpdatingTaskId(taskId);

    try {
      const result = await advanceTaskStatusAction({ taskId, nextStatus });
      if (!result.success) {
        setErrorMessage(result.error);
        return;
      }
      router.refresh();
    } catch {
      setErrorMessage("Could not update task. Please try again.");
    } finally {
      setUpdatingTaskId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Mobile-First Action & Filter Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center justify-between gap-2 sm:order-2">
          <div className="inline-flex h-9 items-center rounded-lg border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("tree")}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors",
                viewMode === "tree"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <ListTree className="size-3.5" />
              Tree
            </button>
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors",
                viewMode === "board"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <LayoutGrid className="size-3.5" />
              Board
            </button>
          </div>

          <Button
            type="button"
            onClick={openModal}
            className="h-9 rounded-lg shrink-0"
          >
            <Plus className="size-4" />
            New Task
          </Button>
        </div>

        <div className="flex flex-1 flex-col gap-2 sm:order-1 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-52">
            <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Search tasks"
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 rounded-lg pl-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filter by event"
              className={cn(selectClassName, "flex-1 sm:w-44 sm:flex-none")}
              value={selectedEvent}
              onChange={(e) => setSelectedEvent(e.target.value)}
            >
              <option value="all">All events</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyMine((prev) => !prev)}
              className={cn(
                "inline-flex h-9 shrink-0 items-center rounded-lg border px-3 text-xs font-medium transition-colors",
                onlyMine
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              My tasks
            </button>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setErrorMessage(null)}
            className="rounded p-0.5 hover:bg-destructive/15"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Mobile Segmented Tabs (Board view only) */}
      {viewMode === "board" && (
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted/60 p-1 md:hidden">
          {COLUMNS.map((col) => {
            const count = filteredTasks.filter(
              (t) => t.status === col.status,
            ).length;
            const active = mobileTab === col.status;
            return (
              <button
                key={col.status}
                type="button"
                onClick={() => setMobileTab(col.status)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-all",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground",
                )}
              >
                <span className={cn("size-1.5 rounded-full", col.dotClass)} />
                <span>{col.title}</span>
                <span className="opacity-60">{count}</span>
              </button>
            );
          })}
        </div>
      )}

      {viewMode === "tree" ? (
        /* Event -> Status -> Tasks Tree View */
        <div className="flex flex-col gap-4">
          {treeGroups.length === 0 ? (
            <p className="rounded-2xl border border-dashed bg-muted/20 py-12 text-center text-xs text-muted-foreground">
              No tasks match your current filters.
            </p>
          ) : (
            treeGroups.map((group) => {
              const isCollapsed = Boolean(collapsedEvents[group.eventId]);
              const doneInGroup = group.items.filter(
                (t) => t.status === "done",
              ).length;
              const remainingInGroup = group.items.length - doneInGroup;
              const eventColor =
                eventColorMap.get(group.eventId) ?? EVENT_COLORS[0];

              return (
                <div
                  key={group.eventId}
                  className="rounded-2xl border border-border/70 bg-card p-4 sm:p-5"
                >
                  <button
                    type="button"
                    onClick={() => toggleEventBranch(group.eventId)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-muted/50"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {isCollapsed ? (
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                      )}
                      <span
                        className={cn(
                          "size-2.5 shrink-0 rounded-full",
                          eventColor.dot,
                        )}
                      />
                      <span className="truncate text-sm font-semibold tracking-tight sm:text-base">
                        {group.eventTitle}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-muted-foreground">
                      {remainingInGroup === 0
                        ? "All done"
                        : `${remainingInGroup} left`}
                    </span>
                  </button>

                  {!isCollapsed && (
                    <div
                      className={cn(
                        "ml-3 mt-3.5 flex flex-col gap-3.5 border-l-2 pl-3.5 sm:ml-4 sm:pl-5",
                        eventColor.treeLine,
                      )}
                    >
                      {COLUMNS.map((statusCol) => {
                        const statusTasks = group.items.filter(
                          (t) => t.status === statusCol.status,
                        );
                        if (statusTasks.length === 0) return null;

                        return (
                          <div
                            key={statusCol.status}
                            className="flex flex-col gap-2 rounded-xl bg-muted/30 p-3 sm:p-3.5"
                          >
                            <div className="flex items-center gap-2 px-1">
                              <span
                                className={cn(
                                  "size-2 rounded-full",
                                  statusCol.dotClass,
                                )}
                              />
                              <span className="text-xs font-semibold tracking-wide text-muted-foreground">
                                {statusCol.title} ({statusTasks.length})
                              </span>
                            </div>

                            <div className="flex flex-col divide-y divide-border/50">
                              {statusTasks.map((task) => {
                                const isUpdating = updatingTaskId === task.id;
                                const isMine =
                                  task.assigneeId === currentUserId;

                                return (
                                  <div
                                    key={task.id}
                                    className={cn(
                                      "group flex flex-col gap-2.5 px-1 py-3 first:pt-2 last:pb-1 sm:flex-row sm:items-center sm:justify-between",
                                      task.status === "done" && "opacity-65",
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        "break-words text-sm leading-snug",
                                        task.status === "done"
                                          ? "text-muted-foreground line-through"
                                          : "font-medium text-foreground",
                                      )}
                                    >
                                      {task.title}
                                    </span>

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

                                      {task.status === "todo" && (
                                        <button
                                          type="button"
                                          disabled={isUpdating}
                                          onClick={() =>
                                            handleAdvance(
                                              task.id,
                                              "in_progress",
                                            )
                                          }
                                          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-muted/80 px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                                        >
                                          {isUpdating ? "..." : "Start"}
                                          <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                                        </button>
                                      )}

                                      {task.status === "in_progress" && (
                                        <button
                                          type="button"
                                          disabled={isUpdating}
                                          onClick={() =>
                                            handleAdvance(task.id, "done")
                                          }
                                          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
                                        >
                                          <Check className="size-3" />
                                          {isUpdating ? "..." : "Done"}
                                        </button>
                                      )}

                                      {task.status === "done" && (
                                        <span className="inline-flex items-center gap-1 px-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                          <Check className="size-3.5" />
                                          Done
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* 3-Column Board */
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3 md:items-start">
        {COLUMNS.map((column) => {
          const columnTasks = filteredTasks.filter(
            (t) => t.status === column.status,
          );
          const visibleTasks = columnTasks.slice(0, limits[column.status]);
          const remaining = columnTasks.length - visibleTasks.length;

          return (
            <section
              key={column.status}
              aria-label={column.title}
              className={cn(
                "flex flex-col gap-3 rounded-2xl bg-muted/40 p-3.5",
                mobileTab !== column.status && "hidden md:flex",
              )}
            >
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span
                    className={cn("size-2 rounded-full", column.dotClass)}
                  />
                  <h2 className="text-sm font-semibold">{column.title}</h2>
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  {columnTasks.length}
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {columnTasks.length === 0 ? (
                  <p className="rounded-xl border border-dashed bg-background/50 py-10 text-center text-xs text-muted-foreground">
                    {column.emptyText}
                  </p>
                ) : (
                  visibleTasks.map((task) => {
                    const isUpdating = updatingTaskId === task.id;
                    const isMine = task.assigneeId === currentUserId;
                    const eventColor =
                      eventColorMap.get(task.eventId) ?? EVENT_COLORS[0];

                    return (
                      <div
                        key={task.id}
                        className={cn(
                          "group flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all hover:border-border hover:shadow-sm",
                          task.status === "done" && "opacity-75",
                        )}
                      >
                        <div className="space-y-1.5">
                          <p
                            className={cn(
                              "break-words text-sm font-medium leading-snug",
                              task.status === "done" &&
                                "text-muted-foreground line-through",
                            )}
                          >
                            {task.title}
                          </p>
                          {selectedEvent === "all" && (
                            <span
                              className={cn(
                                "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                                eventColor.pill,
                              )}
                            >
                              <span
                                className={cn(
                                  "size-1.5 shrink-0 rounded-full",
                                  eventColor.dot,
                                )}
                              />
                              <span className="truncate">
                                {task.eventTitle}
                              </span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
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

                          {task.status === "todo" && (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() =>
                                handleAdvance(task.id, "in_progress")
                              }
                              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-muted/80 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
                            >
                              {isUpdating ? "..." : "Start"}
                              <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                            </button>
                          )}

                          {task.status === "in_progress" && (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleAdvance(task.id, "done")}
                              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-primary px-2.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
                            >
                              <Check className="size-3" />
                              {isUpdating ? "..." : "Done"}
                            </button>
                          )}

                          {task.status === "done" && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                              <Check className="size-3.5" />
                              Done
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}

                {remaining > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setLimits((prev) => ({
                        ...prev,
                        [column.status]: prev[column.status] + INITIAL_LIMIT,
                      }))
                    }
                    className="rounded-lg py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-background/60 hover:text-foreground"
                  >
                    Show {Math.min(remaining, INITIAL_LIMIT)} more ({remaining}{" "}
                    left)
                  </button>
                )}
              </div>
            </section>
          );
        })}
        </div>
      )}

      {/* Compact Popup Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-task-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={closeModal}
        >
          <Card
            className="w-full max-w-md rounded-2xl shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-4 pb-3">
              <div>
                <CardTitle id="create-task-title" className="text-base">
                  New Task
                </CardTitle>
                <CardDescription className="text-xs">
                  Add a task to To Do and assign it to a team member.
                </CardDescription>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={closeModal}
                disabled={isCreating}
                className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleCreateTask} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="task-title">Title</Label>
                  <Input
                    id="task-title"
                    name="title"
                    placeholder="e.g. Set up registration desk"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={200}
                    disabled={isCreating}
                    autoFocus
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="task-event">Event</Label>
                  <select
                    id="task-event"
                    name="eventId"
                    className={selectClassName}
                    value={eventId}
                    onChange={(e) => setEventId(e.target.value)}
                    disabled={isCreating || events.length === 0}
                    required
                  >
                    {events.length === 0 ? (
                      <option value="">No events available</option>
                    ) : (
                      events.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.title}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="task-assignee">Assignee</Label>
                  <select
                    id="task-assignee"
                    name="assigneeId"
                    className={selectClassName}
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    disabled={isCreating || assignees.length === 0}
                    required
                  >
                    {assignees.length === 0 ? (
                      <option value="">No staff available</option>
                    ) : (
                      assignees.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {modalError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  >
                    {modalError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={closeModal}
                    disabled={isCreating}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={
                      isCreating ||
                      events.length === 0 ||
                      assignees.length === 0
                    }
                  >
                    {isCreating ? "Adding..." : "Add Task"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
