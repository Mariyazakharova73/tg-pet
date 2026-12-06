"use client";

import { Stethoscope } from "lucide-react";
import { useState, type FormEvent } from "react";
import { appointmentStatuses, type AppointmentDetails } from "@/entities/appointment";
import { formText } from "@/shared/lib/form-text";
import { isLocalDate, localDate } from "@/shared/lib/local-date";
import { useAsyncAction } from "@/shared/lib/useAsyncAction";
import type { RecordVisibility } from "@/shared/model/record-visibility";
import { Button, ModalDialog, VisibilityField } from "@/shared/ui";

type Props = {
  initial?: AppointmentDetails;
  defaultVisibility?: RecordVisibility;
  onSave: (appointment: AppointmentDetails) => void | Promise<void>;
  onCancel: () => void;
};

export function AppointmentForm({ initial, defaultVisibility = "family", onSave, onCancel }: Props) {
  const [error, setError] = useState("");
  const saving = useAsyncAction();
  const [visibility, setVisibility] = useState(initial?.visibility ?? defaultVisibility);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    const person = formText(data, "person");
    const title = formText(data, "title");
    const date = formText(data, "date");
    const time = formText(data, "time");
    const status = formText(data, "status");
    if (!person || !title || !isLocalDate(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      setError("Укажите пациента, врача или клинику, дату и время.");
      return;
    }
    if (status !== "planned" && status !== "completed" && status !== "cancelled") return;

    void saving.run(() => onSave({
      person,
      title,
      date,
      time,
      place: formText(data, "place"),
      companion: formText(data, "companion"),
      status,
      visibility,
    }));
  }

  return (
    <ModalDialog
      title={initial ? "Редактировать приём" : "Новый приём"}
      icon={<Stethoscope size={22} />}
      onClose={() => saving.close(onCancel)}
    >
      <form onSubmit={submit}>
        <label className="organizer-field">
          Пациент
          <input name="person" required autoFocus maxLength={80} defaultValue={initial?.person} placeholder="Например, Маша" />
        </label>
        <label className="organizer-field">
          Врач или клиника
          <input name="title" required maxLength={120} defaultValue={initial?.title} />
        </label>
        <VisibilityField value={visibility} onChange={setVisibility} />
        <div className="organizer-field-grid">
          <label className="organizer-field">
            Дата
            <input name="date" type="date" required defaultValue={initial?.date ?? localDate()} />
          </label>
          <label className="organizer-field">
            Время
            <input name="time" type="time" required defaultValue={initial?.time} />
          </label>
        </div>
        <label className="organizer-field">
          Адрес
          <input name="place" maxLength={200} defaultValue={initial?.place} />
        </label>
        <label className="organizer-field">
          Сопровождающий
          <input name="companion" maxLength={80} defaultValue={initial?.companion} placeholder="Если нужен" />
        </label>
        <label className="organizer-field">
          Статус
          <select name="status" defaultValue={initial?.status ?? "planned"}>
            {Object.entries(appointmentStatuses).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        {(error || saving.error) && <p className="form-error" role="alert">{error || saving.error}</p>}
        <div className="modal-actions">
          <Button variant="secondary" disabled={saving.pending} onClick={onCancel}>Отмена</Button>
          <Button type="submit" disabled={saving.pending}>Сохранить приём</Button>
        </div>
      </form>
    </ModalDialog>
  );
}
