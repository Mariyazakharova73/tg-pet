export const appointmentStatuses = {
  planned: "Запланирован",
  completed: "Завершён",
  cancelled: "Отменён",
} as const;

export type AppointmentStatus = keyof typeof appointmentStatuses;

export type AppointmentDetails = {
  person: string;
  title: string;
  date: string;
  time: string;
  place: string;
  companion: string;
  companionMemberId?: string;
  status: AppointmentStatus;
  visibility: RecordVisibility;
};

export type Appointment = AppointmentDetails & {
  id: number;
  color: "coral" | "blue";
  canEdit?: boolean;
};
import type { RecordVisibility } from "@/shared/model/record-visibility";

