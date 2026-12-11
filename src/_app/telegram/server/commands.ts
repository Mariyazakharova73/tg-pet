import "server-only";

import { invitationCodePattern, type OrganizerCommand } from "@/_pages/organizer/model/organizer-command";
import { isTaskPriority } from "@/entities/task";
import { isLocalDate } from "@/shared/lib/local-date";
import { isRecordVisibility } from "@/shared/model/record-visibility";

export function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function text(value: unknown, limit: number, optional = false) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length <= limit && (optional || trimmed.length > 0) ? trimmed : null;
}

function recordId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 && value <= 2_147_483_647;
}

export function readCommand(input: Record<string, unknown>): OrganizerCommand | null {
  const { action, id, list } = input;
  const details = object(input.details);
  if (action === "createInvite") return { action };
  if (action === "remindTask" && recordId(id)) return { action, id };
  if (action === "saveSeries" && (id === undefined || recordId(id))) {
    const title = text(input.title, 120);
    return title ? { action, id, title } : null;
  }
  if (action === "setSeriesWatched" && recordId(id) && typeof input.watched === "boolean") {
    return { action, id, watched: input.watched };
  }
  if ((action === "toggleItem" || action === "toggleTask") && recordId(id)) return { action, id };
  if (action === "remove" && recordId(id) && (list === "items" || list === "tasks" || list === "appointments" || list === "series")) {
    return { action, id, list };
  }
  if (action === "createFamily" || action === "joinFamily") {
    const memberName = text(input.memberName, 50);
    if (!memberName) return null;
    if (action === "joinFamily") {
      return typeof input.code === "string" && invitationCodePattern.test(input.code)
        ? { action, memberName, code: input.code } : null;
    }
    const name = text(input.name, 70);
    return name ? { action, memberName, name } : null;
  }

  if (action === "saveFamily") {
    const family = object(input.family);
    if (!family || !Array.isArray(family.members) || family.members.length > 30) return null;
    const name = text(family.name, 70);
    const yourName = text(family.yourName, 50);
    const members = family.members.map((member) => text(member, 50));
    if (!name || !yourName || !members.every((member) => member !== null)) return null;
    return { action, family: { name, yourName, members } };
  }

  if (!details || (id !== undefined && !recordId(id))) return null;
  const title = text(details.title, 120);
  if (!title) return null;
  if (action === "saveItem") {
    const meta = text(details.meta, 120, true);
    return meta === null ? null : { action, id, details: { title, meta } };
  }

  const { visibility, date } = details;
  if (!isRecordVisibility(visibility)) return null;
  if (action === "saveTask") {
    const owner = text(details.owner, 50);
    const { priority = "normal" } = details;
    return owner && isTaskPriority(priority) && (date === undefined || isLocalDate(date))
      ? { action, id, details: { title, owner, ...(date ? { date } : {}), visibility, priority } } : null;
  }

  if (action === "saveAppointment") {
    if (!isLocalDate(date)) return null;
    const person = text(details.person, 80);
    const place = text(details.place, 200, true);
    const companion = text(details.companion, 80, true);
    const { status, time, companionMemberId } = details;
    if (!person || place === null || companion === null || typeof time !== "string"
      || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
      || (companionMemberId !== undefined && (typeof companionMemberId !== "string"
        || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(companionMemberId)))
      || (status !== "planned" && status !== "completed" && status !== "cancelled")) return null;
    return { action, id, details: { title, person, date, time, place, companion, companionMemberId, status, visibility } };
  }

  return null;
}
