import type { RecordVisibility } from "@/shared/model/record-visibility";

export type TaskDetails = {
  title: string;
  owner: string;
  date: string;
  visibility: RecordVisibility;
};

export type Task = TaskDetails & {
  id: number;
  tone: "mint" | "peach" | "lavender";
  done: boolean;
  canEdit?: boolean;
};
