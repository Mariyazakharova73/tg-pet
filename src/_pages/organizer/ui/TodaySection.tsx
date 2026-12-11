import type { Appointment } from "@/entities/appointment";
import type { ShoppingItem } from "@/entities/shopping-item";
import type { Task } from "@/entities/task";
import type { OrganizerTab } from "@/widgets/organizer-sidebar";
import { AppointmentsPreview } from "./today/AppointmentsPreview";
import { ShoppingPreview } from "./today/ShoppingPreview";
import { TasksPreview } from "./today/TasksPreview";

type Props = {
  items: ShoppingItem[];
  tasks: Task[];
  appointments: Appointment[];
  pastAppointments: Appointment[];
  onToggleItem: (id: ShoppingItem["id"]) => void;
  onToggleTask: (id: Task["id"]) => void;
  onCompleteAppointment: (appointment: Appointment) => void | Promise<void>;
  onRescheduleAppointment: (id: Appointment["id"]) => void;
  onSelect: (tab: OrganizerTab) => void;
};

export function TodaySection({
  items, tasks, appointments, pastAppointments, onToggleItem, onToggleTask, onSelect,
  onCompleteAppointment, onRescheduleAppointment,
}: Props) {
  const hasAppointments = appointments.length > 0 || pastAppointments.length > 0;
  if (!items.length && !tasks.length && !hasAppointments) return null;

  return (
    <div className="dashboard">
      <div className="section-grid">
        {items.length > 0 && (
          <ShoppingPreview items={items} onOpen={() => onSelect("shopping")} onToggle={onToggleItem} />
        )}
        {tasks.length > 0 && (
          <TasksPreview tasks={tasks} onOpen={() => onSelect("tasks")} onToggle={onToggleTask} />
        )}
        {hasAppointments && (
          <AppointmentsPreview
            appointments={appointments.slice(0, 3)}
            pastAppointments={pastAppointments}
            onOpen={() => onSelect("appointments")}
            onComplete={onCompleteAppointment}
            onReschedule={onRescheduleAppointment}
          />
        )}
      </div>
    </div>
  );
}
