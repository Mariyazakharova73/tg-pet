"use client";

import { useCallback, useEffect, useState, type ComponentProps } from "react";
import { AppointmentForm } from "@/features/create-appointment";
import { QuickAddDialog } from "@/features/quick-add";
import { useAsyncAction } from "@/shared/lib/useAsyncAction";
import { Toast } from "@/shared/ui";
import { OrganizerSidebar, type OrganizerTab } from "@/widgets/organizer-sidebar";
import { getOverview, type RecordList } from "../model/organizer-data";
import type { OrganizerController, TaskNotice } from "../model/organizer-controller";
import { AppointmentsSection } from "./AppointmentsSection";
import { FamilySettingsDialog } from "./FamilySettingsDialog";
import { OrganizerHeader } from "./OrganizerHeader";
import { RemoveRecordDialog } from "./RemoveRecordDialog";
import { SeriesDialog } from "./SeriesDialog";
import { SeriesSection } from "./SeriesSection";
import { ShoppingSection } from "./ShoppingSection";
import { TasksSection } from "./TasksSection";
import { TodaySection } from "./TodaySection";

type Selection =
  | { kind: "shopping" | "task" | "series"; id?: number }
  | { kind: "appointment"; id?: number; reschedule?: boolean };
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
  const [closingDialog, setClosingDialog] = useState<"composer" | "removal" | "settings" | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [toast, setToast] = useState<TaskNotice | null>(null);

  const finishClosingDialog = useCallback(() => {
    if (closingDialog === "composer") setComposer(null);
    if (closingDialog === "removal") setRemoval(null);
    if (closingDialog === "settings") setSettingsOpen(false);
    setClosingDialog(null);
  }, [closingDialog]);

  function showToast(message: string, warning = false) {
    setToast({ message, warning });
  }

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.warning ? 6000 : 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const remindTask = organizer.remindTask;

  useEffect(() => {
    const updateTime = () => setNow(new Date());
    const interval = window.setInterval(updateTime, 15_000);
    document.addEventListener("visibilitychange", updateTime);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", updateTime);
    };
  }, []);

  if (!organizer.data) return <main className="app-loading">Загружаем списки…</main>;

  const { items, tasks, appointments, series, family } = organizer.data;
  const { today, dueTasks, upcomingAppointments, pastAppointments, todayCount } = getOverview(organizer.data, now);
  const openItems = items.filter((item) => !item.done);
  const selectedItem = items.find((item) => item.id === composer?.id);
  const selectedTask = tasks.find((task) => task.id === composer?.id);
  const selectedAppointment = appointments.find((appointment) => appointment.id === composer?.id);
  const selectedSeries = series.find((entry) => entry.id === composer?.id);
  const closeComposer = () => setClosingDialog("composer");
  const composerMotion = { closing: closingDialog === "composer", onClosed: finishClosingDialog };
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
        {active === "today" && <OrganizerHeader heading={`Привет, ${family.yourName}`} name={family.yourName} />}
        {organizer.cannotSave && (
          <p className="storage-warning" role="status">Браузер заблокировал сохранение. Пока страница открыта, изменения доступны здесь.</p>
        )}
        {(syncError || toggle.error) && <p className="storage-warning" role="status">{syncError || toggle.error}</p>}
        {active === "today" && (
          <TodaySection
            items={openItems}
            tasks={dueTasks}
            appointments={upcomingAppointments}
            pastAppointments={pastAppointments}
            onCompleteAppointment={async (appointment) => {
              await organizer.saveAppointment({ ...appointment, status: "completed" }, appointment.id);
              showToast("Запись сохранена");
            }}
            onRescheduleAppointment={(id) => setComposer({ kind: "appointment", id, reschedule: true })}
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
            onAdd={() => setComposer({ kind: "task" })}
            onEdit={(task) => setComposer({ kind: "task", id: task.id })}
            onRemove={(task) => setRemoval({ list: "tasks", id: task.id, title: task.title })}
            onRemind={remindTask && (async (id) => {
              const notice = await remindTask(id);
              if (notice) showToast(notice.message, notice.warning);
            })}
            telegramMembers={cloudSettings?.reminderMembers}
          />
        )}
        {active === "appointments" && (
          <AppointmentsSection
            appointments={appointments}
            onAdd={() => setComposer({ kind: "appointment" })}
            onEdit={(appointment) => setComposer({ kind: "appointment", id: appointment.id })}
            onRemove={(appointment) => setRemoval({ list: "appointments", id: appointment.id, title: appointment.title })}
          />
        )}
        {active === "series" && (
          <SeriesSection
            series={series}
            onSetWatched={(id, watched) => void toggle.run(() => organizer.setSeriesWatched(id, watched))}
            onAdd={() => setComposer({ kind: "series" })}
            onEdit={(entry) => setComposer({ kind: "series", id: entry.id })}
            onRemove={(entry) => setRemoval({ list: "series", id: entry.id, title: entry.title })}
          />
        )}
      </section>
      {composer?.kind === "series" && (composer.id === undefined || selectedSeries) && (
        <SeriesDialog
          motion={composerMotion}
          initialTitle={selectedSeries?.title}
          onClose={closeComposer}
          onSave={async (title) => {
            await organizer.saveSeries(title, composer.id);
            showToast("Запись сохранена");
            closeComposer();
          }}
        />
      )}
      {composer?.kind === "shopping" && (composer.id === undefined || selectedItem) && (
        <QuickAddDialog
          motion={composerMotion}
          kind="shopping"
          initial={selectedItem}
          onClose={closeComposer}
          onSave={async (details) => {
            await organizer.saveItem(details, composer.id);
            showToast("Запись сохранена");
            closeComposer();
          }}
        />
      )}
      {composer?.kind === "task" && (composer.id === undefined || selectedTask) && (
        <QuickAddDialog
          motion={composerMotion}
          kind="task"
          initial={selectedTask}
          assignees={["Вы", ...family.members]}
          onClose={closeComposer}
          onSave={async (details) => {
            const notice = await organizer.saveTask(details, composer.id);
            showToast(notice?.message ?? "Запись сохранена", notice?.warning);
            closeComposer();
          }}
        />
      )}
      {composer?.kind === "appointment" && (composer.id === undefined || selectedAppointment) && (
        <AppointmentForm
          motion={composerMotion}
          initial={selectedAppointment}
          reschedule={composer.reschedule}
          reminderMembers={cloudSettings?.reminderMembers}
          onCancel={closeComposer}
          onSave={async (details) => {
            await organizer.saveAppointment(details, composer.id);
            showToast("Запись сохранена");
            closeComposer();
          }}
        />
      )}
      {removal && (
        <RemoveRecordDialog
          title={removal.title}
          motion={{ closing: closingDialog === "removal", onClosed: finishClosingDialog }}
          onClose={() => setClosingDialog("removal")}
          onRemove={async () => {
            await organizer.remove(removal.list, removal.id);
            showToast("Запись удалена");
            setClosingDialog("removal");
          }}
        />
      )}
      {settingsOpen && (
        <FamilySettingsDialog
          family={family}
          cloud={cloudSettings}
          motion={{ closing: closingDialog === "settings", onClosed: finishClosingDialog }}
          onClose={() => setClosingDialog("settings")}
          onSave={async (details) => {
            await organizer.saveFamily(details);
            showToast("Настройки сохранены");
            setClosingDialog("settings");
          }}
        />
      )}
      {toast && <Toast message={toast.message} warning={toast.warning} />}
    </main>
  );
}
