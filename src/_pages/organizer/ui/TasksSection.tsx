import { CirclePlus, Send } from "lucide-react";
import { useState } from "react";
import { TaskRow, type Task } from "@/entities/task";
import { useAsyncAction } from "@/shared/lib/useAsyncAction";
import type { RecordVisibility } from "@/shared/model/record-visibility";
import { Button, RecordActions, SectionIntro, VisibilityTabs } from "@/shared/ui";

type Props = {
  tasks: Task[];
  today: string;
  onToggle: (id: Task["id"]) => void;
  onAdd: () => void;
  onEdit: (task: Task) => void;
  onRemove: (task: Task) => void;
  onRemind?: (id: Task["id"]) => Promise<void>;
  telegramMembers?: { name: string }[];
};

export function TasksSection({ tasks, today, onToggle, onAdd, onEdit, onRemove, onRemind, telegramMembers }: Props) {
  const [tab, setTab] = useState<RecordVisibility>("family");
  const reminder = useAsyncAction();
  const sorted = tasks.filter((task) => task.visibility === tab)
    .sort((a, b) => a.date.localeCompare(b.date));
  const openTasks = sorted.filter((task) => !task.done);
  const regularTasks = openTasks.filter((task) => task.priority === "normal");
  const completedTasks = sorted.filter((task) => task.done);
  const groups = [
    { title: "Срочные", tasks: openTasks.filter((task) => task.priority === "urgent") },
    { title: "Просрочено", tasks: regularTasks.filter((task) => task.date < today) },
    { title: "Сегодня", tasks: regularTasks.filter((task) => task.date === today) },
    { title: "Позже", tasks: regularTasks.filter((task) => task.date > today) },
  ].filter((group) => group.tasks.length > 0);

  function renderTask(task: Task) {
    const canRemind = onRemind && !task.done && task.visibility === "family" && task.owner !== "Вы"
      && telegramMembers?.some((member) => member.name === task.owner);
    return (
      <div className="editable-row" key={task.id}>
        <TaskRow task={task} onToggle={() => onToggle(task.id)} />
        {task.canEdit !== false && (
          <RecordActions title={task.title} onEdit={() => onEdit(task)} onRemove={() => onRemove(task)}>
            {canRemind && (
              <button
                type="button"
                aria-label={`Напомнить в Telegram о деле «${task.title}»`}
                title="Напомнить в Telegram"
                disabled={reminder.pending}
                onClick={() => void reminder.run(() => onRemind(task.id))}
              >
                <Send size={16} />
              </button>
            )}
          </RecordActions>
        )}
      </div>
    );
  }

  return (
    <div className="page-section">
      <SectionIntro
        title="Дела"
        action={<Button onClick={onAdd}><CirclePlus size={17} /> Новое дело</Button>}
      />
      <VisibilityTabs value={tab} onChange={setTab}>
        {reminder.error && <p className="storage-warning" role="status">{reminder.error}</p>}
        <div className="task-groups">
          {sorted.length === 0 && (
            <div className="full-panel">
              <p className="empty-message">{tab === "personal" ? "У вас пока нет личных дел." : "Общих дел пока нет."}</p>
            </div>
          )}
          {groups.map((group) => (
            <section key={group.title} className="task-group">
              <h2>{group.title}</h2>
              <div className="full-panel">{group.tasks.map(renderTask)}</div>
            </section>
          ))}
          {completedTasks.length > 0 && (
            <details className="full-panel completed-tasks">
              <summary>Выполненные ({completedTasks.length})</summary>
              {completedTasks.map(renderTask)}
            </details>
          )}
        </div>
      </VisibilityTabs>
    </div>
  );
}
