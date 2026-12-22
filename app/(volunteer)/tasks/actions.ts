"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

export type TaskStatus = "todo" | "in_progress" | "done";

export type TaskActionResult =
  | { success: true }
  | { success: false; error: string };

const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required.")
    .max(200, "Task title must be 200 characters or fewer."),
  eventId: z.string().uuid("Please select a valid event."),
  assigneeId: z.string().uuid("Please select a valid assignee."),
});

const updateStatusSchema = z.object({
  taskId: z.string().uuid("Invalid task ID."),
  nextStatus: z.enum(["in_progress", "done"]),
});

const PREVIOUS_STATUS_FOR: Record<"in_progress" | "done", TaskStatus> = {
  in_progress: "todo",
  done: "in_progress",
};

async function authorizeTaskStaff() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false as const, error: "Not authenticated." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("is_admin, is_volunteer")
    .eq("id", user.id)
    .single();

  if (profileError || (!profile?.is_admin && !profile?.is_volunteer)) {
    return {
      ok: false as const,
      error: "Only volunteers or admins can manage tasks.",
    };
  }

  return { ok: true as const, supabase, user };
}

export async function createTaskAction(input: {
  title: string;
  eventId: string;
  assigneeId: string;
}): Promise<TaskActionResult> {
  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid task input.",
    };
  }

  const auth = await authorizeTaskStaff();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  const { title, eventId, assigneeId } = parsed.data;

  const { data: assignees, error: assigneesError } = await auth.supabase.rpc(
    "list_task_assignees",
  );
  if (assigneesError) {
    console.error("Failed to verify task assignee", assigneesError);
    return { success: false, error: "Could not verify the selected assignee." };
  }

  const isValidAssignee = (assignees ?? []).some(
    (member: { id: string }) => member.id === assigneeId,
  );
  if (!isValidAssignee) {
    return {
      success: false,
      error: "Selected assignee must be a volunteer or admin.",
    };
  }

  const { error: insertError } = await auth.supabase.from("tasks").insert({
    title,
    event_id: eventId,
    assignee_id: assigneeId,
    status: "todo",
    created_by: auth.user.id,
  });

  if (insertError) {
    console.error("Failed to create task", insertError);
    return {
      success: false,
      error: "Failed to create task. Please check your inputs and try again.",
    };
  }

  revalidatePath("/tasks");
  return { success: true };
}

export async function advanceTaskStatusAction(input: {
  taskId: string;
  nextStatus: "in_progress" | "done";
}): Promise<TaskActionResult> {
  const parsed = updateStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid status update.",
    };
  }

  const auth = await authorizeTaskStaff();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  const { taskId, nextStatus } = parsed.data;
  const expectedCurrentStatus = PREVIOUS_STATUS_FOR[nextStatus];

  const { data: updated, error: updateError } = await auth.supabase
    .from("tasks")
    .update({ status: nextStatus })
    .eq("id", taskId)
    .eq("status", expectedCurrentStatus)
    .select("id");

  if (updateError) {
    console.error("Failed to update task status", updateError);
    return {
      success: false,
      error: "Failed to update task status. Please try again.",
    };
  }

  if (!updated || updated.length === 0) {
    return {
      success: false,
      error: "Task could not be updated from its current status.",
    };
  }

  revalidatePath("/tasks");
  return { success: true };
}
