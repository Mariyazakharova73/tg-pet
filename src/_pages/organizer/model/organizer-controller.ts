import type { AppointmentDetails } from "@/entities/appointment";
import type { ShoppingDetails } from "@/entities/shopping-item";
import type { TaskDetails } from "@/entities/task";
import type { LocalFamily } from "./family";
import type { OrganizerData, RecordList } from "./organizer-data";

type Result = void | Promise<void>;

export type OrganizerController = {
  data: OrganizerData | null;
  cannotSave: boolean;
  saveItem: (details: ShoppingDetails, id?: number) => Result;
  saveTask: (details: TaskDetails, id?: number) => Result;
  remindTask?: (id: number) => Promise<void>;
  saveAppointment: (details: AppointmentDetails, id?: number) => Result;
  saveSeries: (title: string, id?: number) => Result;
  setSeriesWatched: (id: number, watched: boolean) => Result;
  saveFamily: (family: LocalFamily) => Result;
  toggleItem: (id: number) => Result;
  toggleTask: (id: number) => Result;
  remove: (list: RecordList, id: number) => Result;
};
