"use client";

import { ListChecks, ShoppingBasket } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { ShoppingDetails } from "@/entities/shopping-item";
import type { TaskDetails } from "@/entities/task";
import { formText } from "@/shared/lib/form-text";
import { localDate } from "@/shared/lib/local-date";
import { useAsyncAction } from "@/shared/lib/useAsyncAction";
import type { RecordVisibility } from "@/shared/model/record-visibility";
import { Button, ModalDialog, VisibilityField, type ModalMotion } from "@/shared/ui";

type Props = {
  onClose: () => void;
  motion: ModalMotion;
} & (
  | { kind: "shopping"; initial?: ShoppingDetails; onSave: (details: ShoppingDetails) => void | Promise<void> }
  | {
      kind: "task";
      initial?: TaskDetails;
      assignees: readonly [string, ...string[]];
      onSave: (details: TaskDetails) => void | Promise<void>;
    }
);

export function QuickAddDialog(props: Props) {
  const [error, setError] = useState("");
  const saving = useAsyncAction();
  const isShopping = props.kind === "shopping";
  const [visibility, setVisibility] = useState<RecordVisibility>(
    props.kind === "task" ? props.initial?.visibility ?? "family" : "family",
  );
  const [assignee, setAssignee] = useState(
    props.kind === "task" ? props.initial?.owner ?? props.assignees[0] : "Вы",
  );
  const title = props.initial
    ? isShopping ? "Редактировать покупку" : "Редактировать дело"
    : isShopping ? "Добавить в покупки" : "Новое дело";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    const title = formText(data, "title");
    if (!title) {
      setError("Введите название.");
      return;
    }

    if (props.kind === "shopping") {
      void saving.run(() => props.onSave({ title, meta: formText(data, "meta") }));
      return;
    }

    const owner = visibility === "personal" ? "Вы" : assignee;
    const priority = formText(data, "priority") === "urgent" ? "urgent" : "normal";
    if (!(owner === props.initial?.owner || props.assignees.includes(owner))) {
      setError("Выберите ответственного.");
      return;
    }
    const date = formText(data, "date");
    void saving.run(() => props.onSave({ title, owner, ...(date ? { date } : {}), visibility, priority }));
  }

  return (
    <ModalDialog title={title} icon={isShopping ? <ShoppingBasket size={22} /> : <ListChecks size={22} />} onClose={() => saving.close(props.onClose)} motion={props.motion}>
      <form onSubmit={submit}>
        <label className="organizer-field">
          Название
          <input
            name="title"
            autoFocus
            required
            maxLength={120}
            defaultValue={props.initial?.title}
            placeholder={isShopping ? "Например, молоко" : "Например, собрать рюкзак"}
          />
        </label>
        {props.kind === "shopping" ? (
          <label className="organizer-field">
            Категория или заметка
            <input name="meta" maxLength={120} defaultValue={props.initial?.meta} placeholder="Например, продукты" />
          </label>
        ) : (
          <>
            <VisibilityField value={visibility} onChange={setVisibility} />
            <label className="organizer-field">
              Ответственный
              <select
                name="assignee"
                value={visibility === "personal" ? "Вы" : assignee}
                disabled={visibility === "personal"}
                onChange={(event) => setAssignee(event.target.value)}
              >
                {props.initial && !props.assignees.includes(props.initial.owner) && (
                  <option value={props.initial.owner}>{props.initial.owner}</option>
                )}
                {props.assignees.map((owner) => <option key={owner} value={owner}>{owner}</option>)}
              </select>
            </label>
            <div className="organizer-field-grid">
              <label className="organizer-field">
                Срок (необязательно)
                <input name="date" type="date" defaultValue={props.initial?.date} />
              </label>
              <label className="organizer-field">
                Приоритет
                <select name="priority" defaultValue={props.initial?.priority ?? "normal"}>
                  <option value="normal">Обычное</option>
                  <option value="urgent">Срочное</option>
                </select>
              </label>
            </div>
          </>
        )}
        {(error || saving.error) && <p className="form-error" role="alert">{error || saving.error}</p>}
        <div className="modal-actions">
          <Button variant="secondary" disabled={saving.pending} onClick={props.onClose}>Отмена</Button>
          <Button type="submit" disabled={saving.pending}>{props.initial ? "Сохранить" : "Добавить"}</Button>
        </div>
      </form>
    </ModalDialog>
  );
}
