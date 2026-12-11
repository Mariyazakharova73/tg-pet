"use client";

import { Stethoscope } from "lucide-react";
import { useState, type FormEvent } from "react";
import { appointmentStatuses, type AppointmentDetails } from "@/entities/appointment";
import { formText } from "@/shared/lib/form-text";
import { isLocalDate, localDate } from "@/shared/lib/local-date";
import { useAsyncAction } from "@/shared/lib/useAsyncAction";
import type { RecordVisibility } from "@/shared/model/record-visibility";
import { Button, ModalDialog, VisibilityField, type ModalMotion } from "@/shared/ui";

type Props = {
  initial?: AppointmentDetails;
  reschedule?: boolean;
  reminderMembers?: { id: string; name: string }[];
  onSave: (appointment: AppointmentDetails) => void | Promise<void>;
  onCancel: () => void;
  motion: ModalMotion;
};

export function AppointmentForm({ initial, reschedule = false, reminderMembers, onSave, onCancel, motion }: Props) {
  const [error, setError] = useState("");
  const saving = useAsyncAction();
  const [visibility, setVisibility] = useState<RecordVisibility>(initial?.visibility ?? "family");
  const [companionId, setCompanionId] = useState(initial?.companionMemberId ?? "");
  const linkedCompanion = reminderMembers?.find(({ id }) => id === companionId);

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
    if (reschedule && new Date(`${date}T${time}`).getTime() <= Date.now()) {
      setError("Выберите новую дату и время в будущем.");
      return;
    }
    if (status !== "planned" && status !== "completed" && status !== "cancelled") return;

    void saving.run(() => onSave({
      person,
      title,
      date,
      time,
      place: formText(data, "place"),
      companion: linkedCompanion?.name ?? formText(data, "companion"),
      companionMemberId: linkedCompanion?.id,
      status,
      visibility,
    }));
  }

  return (
    <ModalDialog
      title={reschedule ? "Перенести приём" : initial ? "Редактировать приём" : "Новый приём"}
      icon={<Stethoscope size={22} />}
      onClose={() => saving.close(onCancel)}
      motion={motion}
    >
      <form onSubmit={submit}>
        <label className="organizer-field">
          Пациент
          <input name="person" required autoFocus={!reschedule} maxLength={80} defaultValue={initial?.person} placeholder="Например, Маша" />
        </label>
        <label className="organizer-field">
          Врач или клиника
          <input name="title" required maxLength={120} defaultValue={initial?.title} />
        </label>
        <VisibilityField value={visibility} onChange={setVisibility} />
        <div className="organizer-field-grid">
          <label className="organizer-field">
            Дата
            <input name="date" type="date" required autoFocus={reschedule} defaultValue={initial?.date ?? localDate()} />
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
        {reminderMembers && (
          <label className="organizer-field">
            Сопровождающий из семьи
            <select value={linkedCompanion?.id ?? ""} onChange={(event) => setCompanionId(event.target.value)} aria-describedby="companion-reminder-hint">
              <option value="">Не выбран</option>
              {reminderMembers.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        )}
        {reminderMembers && <p id="companion-reminder-hint" className="field-hint">Вся семья получит напоминание вечером накануне в 21:00 по Ульяновску, если участники разрешили сообщения от бота.</p>}
        {!linkedCompanion && (
          <label className="organizer-field">
            {reminderMembers ? "Имя другого сопровождающего" : "Сопровождающий"}
            <input name="companion" maxLength={80} defaultValue={initial?.companion} placeholder="Если нужен" />
          </label>
        )}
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
