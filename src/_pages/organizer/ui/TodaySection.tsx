import type { Appointment } from "@/entities/appointment";
import type { ShoppingItem } from "@/entities/shopping-item";
import type { Task } from "@/entities/task";
import type { QuickAddKind } from "@/features/quick-add";
import type { OrganizerTab } from "@/widgets/organizer-sidebar";
import { AppointmentsPreview } from "./today/AppointmentsPreview";
import { ShoppingPreview } from "./today/ShoppingPreview";
import { TasksPreview } from "./today/TasksPreview";
import { TodayQuickActions } from "./today/TodayQuickActions";

type Props = {
  items: ShoppingItem[];
  tasks: Task[];
  appointments: Appointment[];
  pastAppointments: Appointment[];
  openCount: number;
  onAdd: (kind: QuickAddKind) => void;
  onToggleItem: (id: ShoppingItem["id"]) => void;
  onToggleTask: (id: Task["id"]) => void;
  onAddAppointment: () => void;
  onCompleteAppointment: (appointment: Appointment) => void | Promise<void>;
  onRescheduleAppointment: (id: Appointment["id"]) => void;
  onSelect: (tab: OrganizerTab) => void;
};

export function TodaySection({
  items, tasks, appointments, pastAppointments, openCount, onAdd, onToggleItem, onToggleTask, onSelect,
  onAddAppointment, onCompleteAppointment, onRescheduleAppointment,
}: Props) {
  return (
    <div className="dashboard">
      <TodayQuickActions onAdd={onAdd} onAppointments={onAddAppointment} />
      <div className="section-grid">
        <AppointmentsPreview
          appointments={appointments.slice(0, 3)}
          pastAppointments={pastAppointments}
          onOpen={() => onSelect("appointments")}
          onComplete={onCompleteAppointment}
          onReschedule={onRescheduleAppointment}
        />
        <TasksPreview tasks={tasks} onOpen={() => onSelect("tasks")} onToggle={onToggleTask} />
        <ShoppingPreview
          items={items}
          openCount={openCount}
          onOpen={() => onSelect("shopping")}
          onAdd={() => onAdd("shopping")}
          onToggle={onToggleItem}
        />
      </div>
    </div>
  );
}
