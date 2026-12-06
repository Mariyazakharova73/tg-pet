import { CirclePlus } from "lucide-react";
import { useState } from "react";
import { AppointmentCard, type Appointment } from "@/entities/appointment";
import type { RecordVisibility } from "@/shared/model/record-visibility";
import { Button, RecordActions, SectionIntro, VisibilityTabs } from "@/shared/ui";
import { compareAppointments } from "../model/organizer-data";

type Props = {
  appointments: Appointment[];
  onAdd: (visibility: RecordVisibility) => void;
  onEdit: (appointment: Appointment) => void;
  onRemove: (appointment: Appointment) => void;
};

export function AppointmentsSection({ appointments, onAdd, onEdit, onRemove }: Props) {
  const [tab, setTab] = useState<RecordVisibility>("personal");
  const sorted = appointments.filter((appointment) => appointment.visibility === tab).sort((a, b) => (
    Number(a.status !== "planned") - Number(b.status !== "planned") || compareAppointments(a, b)
  ));
  return (
    <div className="page-section">
      <SectionIntro
        eyebrow="Личные и общие"
        title="Приёмы"
        description="Дата, место и сопровождающий для каждого визита."
        action={<Button onClick={() => onAdd(tab)}><CirclePlus size={17} /> Добавить приём</Button>}
      />
      <VisibilityTabs value={tab} onChange={setTab}>
        <div className="appointment-list">
          {sorted.length === 0 && <p className="empty-message">{tab === "personal" ? "У вас пока нет личных приёмов." : "Общих приёмов пока нет."}</p>}
          {sorted.map((appointment) => (
            <AppointmentCard
              key={appointment.id}
              appointment={appointment}
              actions={appointment.canEdit !== false && (
                <RecordActions title={appointment.title} onEdit={() => onEdit(appointment)} onRemove={() => onRemove(appointment)} />
              )}
            />
          ))}
        </div>
      </VisibilityTabs>
    </div>
  );
}
