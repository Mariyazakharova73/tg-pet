import { ChevronRight } from "lucide-react";
import { AppointmentRow, type Appointment } from "@/entities/appointment";
import { useAsyncAction } from "@/shared/lib/useAsyncAction";
import { Button } from "@/shared/ui";

type Props = {
  appointments: Appointment[];
  pastAppointments: Appointment[];
  onOpen: () => void;
  onComplete: (appointment: Appointment) => void | Promise<void>;
  onReschedule: (id: Appointment["id"]) => void;
};

export function AppointmentsPreview({ appointments, pastAppointments, onOpen, onComplete, onReschedule }: Props) {
  const completing = useAsyncAction();
  return (
    <section className="panel appointments-panel">
      <div className="panel-head">
        <h3>Приёмы</h3>
        <button onClick={onOpen} className="text-button">
          Все приёмы <ChevronRight size={15} />
        </button>
      </div>
      {pastAppointments.length > 0 && (
        <div className="past-appointments">
          <h4>Нужно отметить</h4>
          {pastAppointments.map((appointment) => (
            <div className="past-appointment" key={appointment.id}>
              <AppointmentRow appointment={appointment} />
              {appointment.canEdit !== false && (
                <div className="past-appointment-actions">
                  <Button
                    variant="secondary"
                    disabled={completing.pending}
                    aria-label={`Завершить приём «${appointment.title}»`}
                    onClick={() => void completing.run(() => onComplete(appointment))}
                  >
                    Завершить
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={completing.pending}
                    aria-label={`Перенести приём «${appointment.title}»`}
                    onClick={() => onReschedule(appointment.id)}
                  >
                    Перенести
                  </Button>
                </div>
              )}
            </div>
          ))}
          {completing.error && <p className="form-error" role="alert">{completing.error}</p>}
        </div>
      )}
      {pastAppointments.length > 0 && <h4 className="upcoming-appointments-title">Ближайшие</h4>}
      {appointments.length === 0 && <p className="empty-message">Предстоящих приёмов нет.</p>}
      {appointments.map((appointment) => <AppointmentRow key={appointment.id} appointment={appointment} />)}
    </section>
  );
}
