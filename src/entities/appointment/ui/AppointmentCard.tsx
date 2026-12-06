import { Clock3, Stethoscope, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { formatLocalDate } from "@/shared/lib/local-date";
import { VisibilityLabel } from "@/shared/ui";
import { appointmentStatuses, type Appointment } from "../model/types";

export function AppointmentCard({ appointment, actions }: { appointment: Appointment; actions?: ReactNode }) {
  return (
    <div className="appointment-card">
      <div className={"appointment-mark " + appointment.color}><Stethoscope size={21} /></div>
      <div className="appointment-details">
        <div className="appointment-title-row">
          <span className="person-chip">{appointment.person}</span>
          <VisibilityLabel visibility={appointment.visibility} />
          <span className="appointment-time"><Clock3 size={14} /> {formatLocalDate(appointment.date)}, {appointment.time}</span>
        </div>
        <h3>{appointment.title}</h3>
        {appointment.place && <p>{appointment.place}</p>}
        <div className="appointment-footer">
          {appointment.companion && <span><UserRound size={14} /> Сопровождает {appointment.companion}</span>}
          <span className={`appointment-status ${appointment.status}`}>{appointmentStatuses[appointment.status]}</span>
        </div>
      </div>
      {actions}
    </div>
  );
}
