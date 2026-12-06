import { ChevronRight } from "lucide-react";
import { TaskRow, type Task } from "@/entities/task";

type Props = {
  tasks: Task[];
  onOpen: () => void;
  onToggle: (id: Task["id"]) => void;
};

export function TasksPreview({ tasks, onOpen, onToggle }: Props) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div><p className="panel-kicker">Сегодня и просроченные</p><h3>Дела</h3></div>
        <button onClick={onOpen} className="text-button">
          Все дела <ChevronRight size={15} />
        </button>
      </div>
      {tasks.length === 0 && <p className="empty-message">Дел к выполнению нет.</p>}
      {tasks.slice(0, 2).map((task) => <TaskRow key={task.id} task={task} onToggle={() => onToggle(task.id)} />)}
    </section>
  );
}
