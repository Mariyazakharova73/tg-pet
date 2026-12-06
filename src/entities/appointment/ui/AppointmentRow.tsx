import { Stethoscope, UserRound } from "lucide-react";
import { formatLocalDate } from "@/shared/lib/local-date";
import { VisibilityLabel } from "@/shared/ui";
import type { Appointment } from "../model/types";

export function AppointmentRow({ appointment }: { appointment: Appointment }) {
  return (
    <div className="appointment-row">
      <div className={"appointment-mark small " + appointment.color}><Stethoscope size={17} /></div>
      <div className="row-main">
        <strong>{appointment.title}</strong>
        <small>
          <VisibilityLabel visibility={appointment.visibility} /> {appointment.person} <i>•</i>{" "}
          {formatLocalDate(appointment.date)}, {appointment.time}
        </small>
      </div>
      {appointment.companion && (
        <div className="appointment-person"><UserRound size={14} /> {appointment.companion}</div>
      )}
    </div>
  );
}
