"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { formText } from "@/shared/lib/form-text";
import { useAsyncAction } from "@/shared/lib/useAsyncAction";
import { Button, ModalDialog, type ModalMotion } from "@/shared/ui";
import type { LocalFamily } from "../model/family";
import { ThemeSettings } from "./ThemeSettings";

type Props = {
  family: LocalFamily;
  cloud?: {
    editableFamily: boolean;
    editableMembers: string[];
    invite?: ReactNode;
    reminderMembers?: { id: string; name: string }[];
    reminderPermission?: ReactNode;
  };
  onSave: (family: LocalFamily) => void | Promise<void>;
  onClose: () => void;
  motion: ModalMotion;
};

export function FamilySettingsDialog({ family, cloud, onSave, onClose, motion }: Props) {
  const [error, setError] = useState("");
  const saving = useAsyncAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    const name = cloud?.editableFamily === false ? family.name : formText(data, "familyName");
    const yourName = formText(data, "yourName");
    const members = formText(data, "members").split("\n").map((member) => member.trim()).filter(Boolean);
    const names = [yourName, ...members, "Вы"].map((member) => member.toLocaleLowerCase("ru-RU"));

    if (!name || !yourName) {
      setError("Укажите название семьи и своё имя.");
      return;
    }
    if (new Set(names).size !== names.length) {
      setError("Укажите разные имена. Имя «Вы» уже используется для вашего профиля.");
      return;
    }
    void saving.run(() => onSave({ name, yourName, members }));
  }

  return (
    <ModalDialog title="Настройки семьи" onClose={() => saving.close(onClose)} motion={motion}>
      <ThemeSettings />
      <form onSubmit={submit}>
        <label className="organizer-field">
          Название семьи
          <input name="familyName" defaultValue={family.name} maxLength={70} required readOnly={cloud?.editableFamily === false} autoFocus />
        </label>
        <label className="organizer-field">
          Ваше имя
          <input name="yourName" defaultValue={family.yourName} maxLength={50} required />
        </label>
        {cloud?.editableFamily !== false && (
          <>
            <label className="organizer-field">
              {cloud ? "Участники без аккаунта" : "Другие участники"}
              <textarea name="members" rows={4} maxLength={500} defaultValue={(cloud?.editableMembers ?? family.members).join("\n")} aria-describedby="family-members-hint" />
            </label>
            <p id="family-members-hint" className="field-hint">
              {cloud ? "По одному имени на строку. Им можно назначать дела. Для входа в семью нужна ссылка-приглашение."
                : "По одному имени на строку. Имена в уже созданных делах можно поменять при редактировании."}
            </p>
          </>
        )}
        {(error || saving.error) && <p className="form-error" role="alert">{error || saving.error}</p>}
        <div className="modal-actions">
          <Button variant="secondary" disabled={saving.pending} onClick={onClose}>Отмена</Button>
          <Button type="submit" disabled={saving.pending}>Сохранить</Button>
        </div>
      </form>
      {cloud?.invite}
      {cloud?.reminderPermission}
    </ModalDialog>
  );
}
