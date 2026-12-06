"use client";

import { useState, type ComponentProps } from "react";
import { AppointmentForm } from "@/features/create-appointment";
import { QuickAddDialog } from "@/features/quick-add";
import type { RecordVisibility } from "@/shared/model/record-visibility";
import { useAsyncAction } from "@/shared/lib/useAsyncAction";
import { OrganizerSidebar, type OrganizerTab } from "@/widgets/organizer-sidebar";
import { getOverview, type RecordList } from "../model/organizer-data";
import type { OrganizerController } from "../model/organizer-controller";
import { AppointmentsSection } from "./AppointmentsSection";
import { FamilySettingsDialog } from "./FamilySettingsDialog";
import { OrganizerHeader } from "./OrganizerHeader";
import { RemoveRecordDialog } from "./RemoveRecordDialog";
import { ShoppingSection } from "./ShoppingSection";
import { TasksSection } from "./TasksSection";
import { TodaySection } from "./TodaySection";

const headings: Record<Exclude<OrganizerTab, "today">, string> = {
  shopping: "Покупки",
  tasks: "Дела семьи",
  appointments: "Приёмы",
};

type Selection = { kind: "shopping" | "task" | "appointment"; id?: number; visibility?: RecordVisibility };
type Removal = { list: RecordList; id: number; title: string };

type Props = {
  organizer: OrganizerController;
  cloudSettings?: ComponentProps<typeof FamilySettingsDialog>["cloud"];
  syncError?: string;
};

export function OrganizerView({ organizer, cloudSettings, syncError }: Props) {
  const toggle = useAsyncAction();
  const [active, setActive] = useState<OrganizerTab>("today");
  const [composer, setComposer] = useState<Selection | null>(null);
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (!organizer.data) return <main className="app-loading">Загружаем списки…</main>;

  const { items, tasks, appointments, family } = organizer.data;
  const { dueTasks, upcomingAppointments, todayCount } = getOverview(organizer.data);
  const openItems = items.filter((item) => !item.done);
  const selectedItem = items.find((item) => item.id === composer?.id);
  const selectedTask = tasks.find((task) => task.id === composer?.id);
  const selectedAppointment = appointments.find((appointment) => appointment.id === composer?.id);
  const closeComposer = () => setComposer(null);
  const toggleItem = (id: number) => void toggle.run(() => organizer.toggleItem(id));
  const toggleTask = (id: number) => void toggle.run(() => organizer.toggleTask(id));

  return (
    <main className="app-shell">
      <OrganizerSidebar
        active={active}
        counts={{
          today: todayCount,
          shopping: openItems.length,
          tasks: tasks.filter((task) => !task.done).length,
          appointments: upcomingAppointments.length,
        }}
        onSelect={setActive}
        familyName={family.name}
        memberNames={[family.yourName, ...family.members]}
        onSettings={() => setSettingsOpen(true)}
      />
      <section className="content">
        <OrganizerHeader heading={active === "today" ? `Привет, ${family.yourName}` : headings[active]} name={family.yourName} />
        {organizer.cannotSave && (
          <p className="storage-warning" role="status">Браузер заблокировал сохранение. Пока страница открыта, изменения доступны здесь.</p>
        )}
        {(syncError || toggle.error) && <p className="storage-warning" role="status">{syncError || toggle.error}</p>}
        {active === "today" && (
          <TodaySection
            items={openItems}
            tasks={dueTasks}
            appointments={upcomingAppointments}
            openCount={openItems.length}
            todayCount={todayCount}
            onAdd={(kind) => setComposer({ kind, visibility: "personal" })}
            onAddAppointment={() => setComposer({ kind: "appointment", visibility: "personal" })}
            onToggleItem={toggleItem}
            onToggleTask={toggleTask}
            onSelect={setActive}
          />
        )}
        {active === "shopping" && (
          <ShoppingSection
            items={items}
            onToggle={toggleItem}
            onAdd={() => setComposer({ kind: "shopping" })}
            onEdit={(item) => setComposer({ kind: "shopping", id: item.id })}
            onRemove={(item) => setRemoval({ list: "items", id: item.id, title: item.title })}
          />
        )}
        {active === "tasks" && (
          <TasksSection
            tasks={tasks}
            onToggle={toggleTask}
            onAdd={(visibility) => setComposer({ kind: "task", visibility })}
            onEdit={(task) => setComposer({ kind: "task", id: task.id })}
            onRemove={(task) => setRemoval({ list: "tasks", id: task.id, title: task.title })}
          />
        )}
        {active === "appointments" && (
          <AppointmentsSection
            appointments={appointments}
            onAdd={(visibility) => setComposer({ kind: "appointment", visibility })}
            onEdit={(appointment) => setComposer({ kind: "appointment", id: appointment.id })}
            onRemove={(appointment) => setRemoval({ list: "appointments", id: appointment.id, title: appointment.title })}
          />
        )}
      </section>
      {composer?.kind === "shopping" && (composer.id === undefined || selectedItem) && (
        <QuickAddDialog
          kind="shopping"
          initial={selectedItem}
          onClose={closeComposer}
          onSave={async (details) => {
            await organizer.saveItem(details, composer.id);
            closeComposer();
          }}
        />
      )}
      {composer?.kind === "task" && (composer.id === undefined || selectedTask) && (
        <QuickAddDialog
          kind="task"
          initial={selectedTask}
          defaultVisibility={composer.visibility}
          assignees={["Вы", ...family.members]}
          onClose={closeComposer}
          onSave={async (details) => {
            await organizer.saveTask(details, composer.id);
            closeComposer();
          }}
        />
      )}
      {composer?.kind === "appointment" && (composer.id === undefined || selectedAppointment) && (
        <AppointmentForm
          initial={selectedAppointment}
          defaultVisibility={composer.visibility}
          onCancel={closeComposer}
          onSave={async (details) => {
            await organizer.saveAppointment(details, composer.id);
            closeComposer();
          }}
        />
      )}
      {removal && (
        <RemoveRecordDialog
          title={removal.title}
          onClose={() => setRemoval(null)}
          onRemove={async () => {
            await organizer.remove(removal.list, removal.id);
            setRemoval(null);
          }}
        />
      )}
      {settingsOpen && (
        <FamilySettingsDialog
          family={family}
          cloud={cloudSettings}
          onClose={() => setSettingsOpen(false)}
          onSave={async (details) => {
            await organizer.saveFamily(details);
            setSettingsOpen(false);
          }}
        />
      )}
    </main>
  );
}
