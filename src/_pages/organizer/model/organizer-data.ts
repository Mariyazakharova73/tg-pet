import { appointmentStatuses, type Appointment } from "@/entities/appointment";
import type { Series } from "@/entities/series";
import type { ShoppingItem } from "@/entities/shopping-item";
import type { Task } from "@/entities/task";
import { isLocalDate, localDate } from "@/shared/lib/local-date";
import { isRecordVisibility, type RecordVisibility } from "@/shared/model/record-visibility";
import { demoFamily, isLocalFamily, type LocalFamily } from "./family";

export type OrganizerData = {
  family: LocalFamily;
  items: ShoppingItem[];
  tasks: Task[];
  appointments: Appointment[];
  series: Series[];
};

export type RecordList = "items" | "tasks" | "appointments" | "series";

type StoredRecord<T> = Omit<T, "visibility"> & { visibility?: RecordVisibility };
type StoredTask = StoredRecord<Omit<Task, "priority">> & { priority?: unknown };

function withVisibility<T extends { visibility?: RecordVisibility }>(record: T) {
  return { ...record, visibility: record.visibility ?? "family" };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isItem(value: unknown): value is ShoppingItem {
  return isRecord(value) && Number.isSafeInteger(value.id)
    && typeof value.title === "string" && typeof value.meta === "string" && typeof value.done === "boolean";
}

function isSeries(value: unknown): value is Series {
  return isRecord(value) && Number.isSafeInteger(value.id)
    && typeof value.title === "string" && typeof value.watched === "boolean";
}

function isTask(value: unknown): value is StoredTask {
  return isRecord(value) && Number.isSafeInteger(value.id)
    && typeof value.title === "string" && typeof value.owner === "string"
    && (value.date === undefined || isLocalDate(value.date))
    && typeof value.done === "boolean" && (value.visibility === undefined || isRecordVisibility(value.visibility))
    && (value.tone === "mint" || value.tone === "peach" || value.tone === "lavender");
}

function isAppointment(value: unknown): value is StoredRecord<Appointment> {
  return isRecord(value) && Number.isSafeInteger(value.id)
    && typeof value.person === "string" && typeof value.title === "string" && isLocalDate(value.date)
    && typeof value.time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value.time)
    && typeof value.place === "string" && typeof value.companion === "string"
    && typeof value.status === "string" && Object.hasOwn(appointmentStatuses, value.status)
    && (value.visibility === undefined || isRecordVisibility(value.visibility))
    && (value.color === "coral" || value.color === "blue");
}

export function parseOrganizerData(snapshot: string): OrganizerData | undefined {
  if (!snapshot) return;

  try {
    const data: unknown = JSON.parse(snapshot);
    if (isRecord(data) && data.version === 1) {
      return readOrganizerData({ ...data, family: isLocalFamily(data.family) ? data.family : demoFamily });
    }
  } catch {
    return;
  }
}

export function readOrganizerData(data: unknown): OrganizerData | undefined {
  if (!isRecord(data) || !isLocalFamily(data.family)
    || !Array.isArray(data.items) || !data.items.every(isItem)
    || !Array.isArray(data.tasks) || !data.tasks.every(isTask)
    || !Array.isArray(data.appointments) || !data.appointments.every(isAppointment)) return;
  const series = data.series ?? [];
  if (!Array.isArray(series) || !series.every(isSeries)) return;

  return {
    family: data.family,
    items: data.items,
    tasks: data.tasks.map((task) => ({ ...withVisibility(task), priority: task.priority === "urgent" ? "urgent" : "normal" })),
    appointments: data.appointments.map(withVisibility),
    series,
  };
}

export function saveRecord<T extends { id: number }>(
  records: T[],
  id: number | undefined,
  save: (previous: T | undefined, id: number) => T,
) {
  if (id !== undefined) {
    return records.map((record) => record.id === id ? save(record, id) : record);
  }
  const nextId = records.reduce((next, record) => Math.max(next, record.id + 1), Date.now());
  return [save(undefined, nextId), ...records];
}

export function compareAppointments(a: Appointment, b: Appointment) {
  return a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
}

export function getOverview(data: OrganizerData, now = new Date()) {
  const today = localDate(0, now);
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const dueTasks = data.tasks.filter((task) => !task.done)
    .sort((a, b) => {
      if (a.priority !== b.priority) return a.priority === "urgent" ? -1 : 1;
      return a.title.localeCompare(b.title, "ru");
    });
  const upcomingAppointments: Appointment[] = [];
  const pastAppointments: Appointment[] = [];
  for (const appointment of data.appointments) {
    if (appointment.status !== "planned") continue;
    const hasPassed = appointment.date < today || (appointment.date === today && appointment.time < time);
    (hasPassed ? pastAppointments : upcomingAppointments).push(appointment);
  }
  upcomingAppointments.sort(compareAppointments);
  pastAppointments.sort((a, b) => compareAppointments(b, a));

  return {
    today,
    dueTasks,
    upcomingAppointments,
    pastAppointments,
    todayCount: dueTasks.length + pastAppointments.length
      + upcomingAppointments.filter((appointment) => appointment.date === today).length,
  };
}
