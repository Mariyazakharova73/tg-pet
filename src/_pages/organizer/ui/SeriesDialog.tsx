"use client";

import { Tv } from "lucide-react";
import { useState, type FormEvent } from "react";
import { formText } from "@/shared/lib/form-text";
import { useAsyncAction } from "@/shared/lib/useAsyncAction";
import { Button, ModalDialog, type ModalMotion } from "@/shared/ui";

type Props = {
  initialTitle?: string;
  onSave: (title: string) => void | Promise<void>;
  onClose: () => void;
  motion: ModalMotion;
};

export function SeriesDialog({ initialTitle, onSave, onClose, motion }: Props) {
  const saving = useAsyncAction();
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = formText(new FormData(event.currentTarget), "title");
    setError(title ? "" : "Введите название сериала.");
    if (title) void saving.run(() => onSave(title));
  }

  return (
    <ModalDialog title={initialTitle === undefined ? "Добавить сериал" : "Редактировать сериал"} icon={<Tv size={22} />} onClose={() => saving.close(onClose)} motion={motion}>
      <form onSubmit={submit}>
        <label className="organizer-field">
          Название
          <input name="title" defaultValue={initialTitle} autoFocus required maxLength={120} />
        </label>
        {(error || saving.error) && <p className="form-error" role="alert">{error || saving.error}</p>}
        <div className="modal-actions">
          <Button variant="secondary" disabled={saving.pending} onClick={onClose}>Отмена</Button>
          <Button type="submit" disabled={saving.pending}>Сохранить</Button>
        </div>
      </form>
    </ModalDialog>
  );
}
