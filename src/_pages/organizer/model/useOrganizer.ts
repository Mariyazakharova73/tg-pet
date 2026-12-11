import type { AppointmentDetails } from "@/entities/appointment";
import type { ShoppingDetails } from "@/entities/shopping-item";
import type { TaskDetails } from "@/entities/task";
import type { LocalFamily } from "./family";
import { saveRecord, type RecordList } from "./organizer-data";
import { useOrganizerData } from "./useOrganizerData";

export function useOrganizer() {
  const { data, update, cannotSave } = useOrganizerData();

  function saveItem(details: ShoppingDetails, recordId?: number) {
    update((current) => ({
      ...current,
      items: saveRecord(current.items, recordId, (previous, id) => ({ id, done: previous?.done ?? false, ...details })),
    }));
  }

  function saveTask(details: TaskDetails, recordId?: number) {
    update((current) => ({
      ...current,
      tasks: saveRecord(current.tasks, recordId, (previous, id) => ({
        id,
        done: previous?.done ?? false,
        tone: previous?.tone ?? "mint",
        ...details,
      })),
    }));
  }

  function saveAppointment(details: AppointmentDetails, recordId?: number) {
    update((current) => ({
      ...current,
      appointments: saveRecord(current.appointments, recordId, (previous, id) => ({
        id, color: previous?.color ?? "blue", ...details,
      })),
    }));
  }

  function toggleItem(id: number) {
    update((current) => ({
      ...current,
      items: current.items.map((item) => item.id === id ? { ...item, done: !item.done } : item),
    }));
  }

  function saveSeries(title: string, recordId?: number) {
    update((current) => ({
      ...current,
      series: saveRecord(current.series, recordId, (previous, id) => ({
        id,
        title,
        watched: previous?.watched ?? false,
      })),
    }));
  }

  function setSeriesWatched(id: number, watched: boolean) {
    update((current) => ({
      ...current,
      series: current.series.map((entry) => entry.id === id ? { ...entry, watched } : entry),
    }));
  }

  function toggleTask(id: number) {
    update((current) => ({
      ...current,
      tasks: current.tasks.map((task) => task.id === id ? { ...task, done: !task.done } : task),
    }));
  }

  function remove(list: RecordList, id: number) {
    update((current) => ({ ...current, [list]: current[list].filter((record) => record.id !== id) }));
  }

  function saveFamily(family: LocalFamily) {
    update((current) => ({ ...current, family }));
  }

  return { data, cannotSave, saveItem, saveTask, saveAppointment, saveSeries, setSeriesWatched, toggleItem, toggleTask, remove, saveFamily };
}
