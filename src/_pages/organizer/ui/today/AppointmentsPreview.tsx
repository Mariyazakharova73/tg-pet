import { ChevronRight } from "lucide-react";
import { AppointmentRow, type Appointment } from "@/entities/appointment";

type Props = {
  appointments: Appointment[];
  onOpen: () => void;
};

export function AppointmentsPreview({ appointments, onOpen }: Props) {
  return (
    <section className="panel appointments-panel">
      <div className="panel-head">
        <div><p className="panel-kicker">Ближайшее</p><h3>Приёмы</h3></div>
        <button onClick={onOpen} className="text-button">
          Все приёмы <ChevronRight size={15} />
        </button>
      </div>
      {appointments.length === 0 && <p className="empty-message">Предстоящих приёмов нет.</p>}
      {appointments.map((appointment) => <AppointmentRow key={appointment.id} appointment={appointment} />)}
    </section>
  );
}
