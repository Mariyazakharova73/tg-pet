import { invitationCodePattern, type OrganizerCommand } from "./organizer-command";
import { readOrganizerData, type OrganizerData } from "./organizer-data";

export type TelegramSnapshot = {
  data: OrganizerData | null;
  accountName: string;
  isFamilyOwner: boolean;
  managedMembers: string[];
  reminderMembers?: { id: string; name: string }[];
  startInvite: string | null;
  invite: string | null;
  taskNotice?: string;
  taskNoticeSent?: boolean;
};

export class TelegramRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function readInvite(value: unknown) {
  return typeof value === "string" && invitationCodePattern.test(value) ? value : null;
}

export async function requestTelegram(command?: OrganizerCommand | { action: "signIn"; initData: string }): Promise<TelegramSnapshot> {
  let response: Response;
  try {
    response = await fetch("/api/telegram", command
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(command), cache: "no-store" }
      : { cache: "no-store" });
  } catch {
    throw new TelegramRequestError("Связь прервалась. Проверьте подключение и попробуйте ещё раз.", 503);
  }

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new TelegramRequestError(typeof result?.error === "string" ? result.error : "Сервис временно недоступен.", response.status);
  }
  const data = result?.data === null ? null : readOrganizerData(result?.data);
  if (data === undefined || typeof result.accountName !== "string"
    || !Array.isArray(result.managedMembers) || !result.managedMembers.every((name: unknown) => typeof name === "string")) {
    throw new TelegramRequestError("Сервер вернул неполные данные. Попробуйте ещё раз.", 503);
  }
  return {
    data,
    accountName: result.accountName,
    isFamilyOwner: result.isFamilyOwner === true,
    managedMembers: result.managedMembers,
    reminderMembers: result.reminderMembers,
    startInvite: readInvite(result.startInvite),
    invite: readInvite(result.invite),
    taskNotice: typeof result.taskNotice === "string" ? result.taskNotice : undefined,
    taskNoticeSent: typeof result.taskNoticeSent === "boolean" ? result.taskNoticeSent : undefined,
  };
}
