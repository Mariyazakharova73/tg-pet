import { formatLocalDate, localDate } from "@/shared/lib/local-date";
import { CheckableRow, VisibilityLabel } from "@/shared/ui";
import type { Task } from "../model/types";

type Props = {
  task: Task;
  onToggle: () => void;
};

export function TaskRow({ task, onToggle }: Props) {
  const overdue = !task.done && task.date < localDate();

  return (
    <CheckableRow
      title={task.title}
      details={
        <>
          {task.priority === "urgent" && <span className="task-priority">Срочное</span>}
          <VisibilityLabel visibility={task.visibility} /> {task.owner} <i>•</i>{" "}
          {overdue && <span className="overdue-label">Просрочено · </span>}
          <time className="task-date" dateTime={task.date}>{formatLocalDate(task.date)}</time>
        </>
      }
      checked={task.done}
      onToggle={onToggle}
      className="task-row"
      indicatorClassName={task.tone}
    />
  );
}
