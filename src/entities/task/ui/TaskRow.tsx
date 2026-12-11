import { CheckableRow, VisibilityLabel } from "@/shared/ui";
import type { Task } from "../model/types";

type Props = {
  task: Task;
  onToggle: () => void;
};

export function TaskRow({ task, onToggle }: Props) {
  return (
    <CheckableRow
      title={task.title}
      details={
        <>
          {task.priority === "urgent" && <span className="task-priority">Срочное</span>}
          <VisibilityLabel visibility={task.visibility} /> {task.owner}
        </>
      }
      checked={task.done}
      onToggle={onToggle}
      className="task-row"
      indicatorClassName={task.tone}
    />
  );
}
