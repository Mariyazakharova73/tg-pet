import type { RecordVisibility } from "@/shared/model/record-visibility";

export type TaskPriority = "normal" | "urgent";

export function isTaskPriority(value: unknown): value is TaskPriority {
  return value === "normal" || value === "urgent";
}

export type TaskDetails = {
  title: string;
  owner: string;
  date?: string;
  visibility: RecordVisibility;
  priority: TaskPriority;
};

export type Task = TaskDetails & {
  id: number;
  tone: "mint" | "peach" | "lavender";
  done: boolean;
  canEdit?: boolean;
};
