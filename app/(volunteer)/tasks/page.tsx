import { Suspense } from "react";

import { requireAdminOrVolunteer } from "@/lib/auth/require-role";
import {
  TaskBoard,
  type TaskAssigneeOption,
  type TaskBoardItem,
  type TaskEventOption,
} from "@/components/volunteer/task-board";
import type { TaskStatus } from "./actions";

type TaskQueryRow = {
  id: string;
  title: string;
  status: TaskStatus;
  event_id: string;
  assignee_id: string | null;
  created_at: string;
  events: { title: string } | null;
};

type AssigneeRpcRow = {
  id: string;
  full_name: string | null;
  email: string | null;
};

type EventQueryRow = {
  id: string;
  title: string;
};

function TasksBoardSkeleton() {
  return (
    <div className="flex flex-col gap-6 animate-pulse">
      <div className="h-10 w-full rounded-xl bg-muted/60" />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {[0, 1, 2].map((col) => (
          <div
            key={col}
            className="flex flex-col gap-3 rounded-2xl bg-muted/40 p-3.5"
          >
            <div className="h-5 w-24 rounded bg-muted" />
            <div className="h-24 rounded-xl bg-muted/70" />
            <div className="h-24 rounded-xl bg-muted/70" />
          </div>
        ))}
      </div>
    </div>
  );
}

async function VolunteerTasksContent() {
  const { supabase, user } = await requireAdminOrVolunteer();

  const [tasksResult, eventsResult, assigneesResult] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "id, title, status, event_id, assignee_id, created_at, events ( title )",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("events")
      .select("id, title")
      .neq("status", "archived")
      .order("start_at", { ascending: true }),
    supabase.rpc("list_task_assignees"),
  ]);

  if (tasksResult.error) {
    console.error("Error loading tasks", tasksResult.error);
  }
  if (eventsResult.error) {
    console.error("Error loading events for task board", eventsResult.error);
  }
  if (assigneesResult.error) {
    console.error("Error loading task assignees", assigneesResult.error);
  }

  const assigneeRows = (assigneesResult.data ?? []) as AssigneeRpcRow[];
  const assigneeMap = new Map<string, string>();
  const assignees: TaskAssigneeOption[] = assigneeRows.map((row) => {
    const label = row.full_name?.trim() || row.email?.trim() || "Unknown";
    assigneeMap.set(row.id, label);
    return { id: row.id, label };
  });

  const events: TaskEventOption[] = (
    (eventsResult.data ?? []) as EventQueryRow[]
  ).map((ev) => ({
    id: ev.id,
    title: ev.title,
  }));

  const tasks: TaskBoardItem[] = (
    (tasksResult.data ?? []) as unknown as TaskQueryRow[]
  ).map((task) => ({
    id: task.id,
    title: task.title,
    status: task.status,
    eventId: task.event_id,
    eventTitle: task.events?.title ?? "Unknown event",
    assigneeId: task.assignee_id,
    assigneeLabel: task.assignee_id
      ? (assigneeMap.get(task.assignee_id) ?? "Unassigned")
      : "Unassigned",
    createdAt: task.created_at,
  }));

  const loadError = Boolean(
    tasksResult.error || eventsResult.error || assigneesResult.error,
  );

  return (
    <TaskBoard
      tasks={tasks}
      events={events}
      assignees={assignees}
      currentUserId={user.id}
      loadError={loadError}
    />
  );
}

export default function VolunteerTasksPage() {
  return (
    <main className="w-full max-w-5xl mx-auto px-5 py-8 flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Volunteer Task Board
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Create, assign, and track event preparation tasks across your team.
        </p>
      </div>

      <Suspense fallback={<TasksBoardSkeleton />}>
        <VolunteerTasksContent />
      </Suspense>
    </main>
  );
}
