import { CirclePlus } from "lucide-react";
import { useState } from "react";
import { TaskRow, type Task } from "@/entities/task";
import type { RecordVisibility } from "@/shared/model/record-visibility";
import { Button, RecordActions, SectionIntro, VisibilityTabs } from "@/shared/ui";

type Props = {
  tasks: Task[];
  onToggle: (id: Task["id"]) => void;
  onAdd: (visibility: RecordVisibility) => void;
  onEdit: (task: Task) => void;
  onRemove: (task: Task) => void;
};

export function TasksSection({ tasks, onToggle, onAdd, onEdit, onRemove }: Props) {
  const [tab, setTab] = useState<RecordVisibility>("personal");
  const sorted = tasks.filter((task) => task.visibility === tab)
    .sort((a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date));
  return (
    <div className="page-section">
      <SectionIntro
        eyebrow="Личные и общие"
        title="Дела"
        description="Назначьте ответственного и укажите срок."
        action={<Button onClick={() => onAdd(tab)}><CirclePlus size={17} /> Новое дело</Button>}
      />
      <VisibilityTabs value={tab} onChange={setTab}>
        <div className="full-panel">
          {sorted.length === 0 && <p className="empty-message">{tab === "personal" ? "У вас пока нет личных дел." : "Общих дел пока нет."}</p>}
          {sorted.map((task) => (
            <div className="editable-row" key={task.id}>
              <TaskRow task={task} onToggle={() => onToggle(task.id)} />
              {task.canEdit !== false && <RecordActions title={task.title} onEdit={() => onEdit(task)} onRemove={() => onRemove(task)} />}
            </div>
          ))}
        </div>
      </VisibilityTabs>
    </div>
  );
}
