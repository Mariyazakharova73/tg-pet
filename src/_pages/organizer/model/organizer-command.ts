import type { AppointmentDetails } from "@/entities/appointment";
import type { ShoppingDetails } from "@/entities/shopping-item";
import type { TaskDetails } from "@/entities/task";
import type { LocalFamily } from "./family";
import type { RecordList } from "./organizer-data";

export type OrganizerCommand =
  | { action: "saveItem"; id?: number; details: ShoppingDetails }
  | { action: "saveTask"; id?: number; details: TaskDetails }
  | { action: "remindTask"; id: number }
  | { action: "saveAppointment"; id?: number; details: AppointmentDetails }
  | { action: "saveSeries"; id?: number; title: string }
  | { action: "setSeriesWatched"; id: number; watched: boolean }
  | { action: "toggleItem" | "toggleTask"; id: number }
  | { action: "remove"; list: RecordList; id: number }
  | { action: "saveFamily"; family: LocalFamily }
  | { action: "createFamily"; name: string; memberName: string }
  | { action: "joinFamily"; code: string; memberName: string }
  | { action: "createInvite" };

export const invitationCodePattern = /^[a-f0-9]{48}$/;
