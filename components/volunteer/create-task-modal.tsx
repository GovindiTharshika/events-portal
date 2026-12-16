"use client";

import { X } from "lucide-react";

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
import {
  selectClassName,
  type TaskAssigneeOption,
  type TaskEventOption,
} from "./task-types";

type CreateTaskModalProps = {
  isOpen: boolean;
  isCreating: boolean;
  title: string;
  eventId: string;
  assigneeId: string;
  events: TaskEventOption[];
  assignees: TaskAssigneeOption[];
  error: string | null;
  onTitleChange: (value: string) => void;
  onEventChange: (value: string) => void;
  onAssigneeChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
};

export function CreateTaskModal({
  isOpen,
  isCreating,
  title,
  eventId,
  assigneeId,
  events,
  assignees,
  error,
  onTitleChange,
  onEventChange,
  onAssigneeChange,
  onClose,
  onSubmit,
}: CreateTaskModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-task-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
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
            onClick={onClose}
            disabled={isCreating}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </CardHeader>

        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="task-title">Title</Label>
              <Input
                id="task-title"
                name="title"
                placeholder="e.g. Set up registration desk"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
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
                onChange={(e) => onEventChange(e.target.value)}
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
                onChange={(e) => onAssigneeChange(e.target.value)}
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

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={onClose}
                disabled={isCreating}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  isCreating || events.length === 0 || assignees.length === 0
                }
              >
                {isCreating ? "Adding..." : "Add Task"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
