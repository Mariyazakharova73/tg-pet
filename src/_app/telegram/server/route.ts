import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { readCommand, object } from "./commands";
import { getTelegramConfig, type TelegramConfig } from "./config";
import { callDatabase, DatabaseError } from "./database";
import { verifyTelegramInitData } from "./init-data";
import { notifyAssignee, type TaskNotification } from "./task-notifications";

const cookie = "__Host-vmeste";
const sessionSeconds = 7 * 24 * 60 * 60;
const messages: Record<string, string> = {
  invalid_session: "Откройте «Вместе» из Telegram, чтобы войти заново.",
  replayed_login: "Данные входа уже использованы. Закройте приложение и откройте его из Telegram ещё раз.",
  family_required: "Сначала создайте семью или примите приглашение.",
  forbidden: "Для этого действия недостаточно прав.",
  invalid_invite: "Приглашение истекло или уже использовано. Попросите новое.",
  already_member: "Вы уже состоите в семье.",
  duplicate_name: "Такое имя уже есть в семье. Укажите другое имя.",
  member_in_use: "Участник указан в делах. Сначала назначьте эти дела другому участнику.",
  unavailable_assignee: "Ответственный больше не доступен. Выберите другого.",
  task_reminder_unavailable: "Для этого дела напоминание недоступно.",
  task_reminder_recent: "Напоминание уже запрашивали. Попробуйте через 30 секунд.",
  unavailable_companion: "Сопровождающий больше не доступен. Выберите другого.",
  invalid_command: "Проверьте данные и попробуйте ещё раз.",
};

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function failure(error: unknown) {
  if (error instanceof DatabaseError && Object.hasOwn(messages, error.code)) {
    return json({ error: messages[error.code] }, error.status);
  }
  return json({ error: "Не удалось связаться с базой. Попробуйте ещё раз." }, 503);
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function sessionHash(request: NextRequest) {
  const token = request.cookies.get(cookie)?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? hashToken(token) : null;
}

async function signIn(request: NextRequest, config: TelegramConfig, input: Record<string, unknown>) {
  const identity = typeof input.initData === "string" ? verifyTelegramInitData(input.initData, config.botToken) : null;
  if (!identity) return json({ error: "Telegram не подтвердил вход. Откройте приложение заново из бота." }, 401);

  const previous = sessionHash(request);
  const token = randomBytes(32).toString("hex");
  const data = await callDatabase(config, "vmeste_sign_in", {
    p_telegram_id: identity.telegramId,
    p_name: identity.name,
    p_login_hash: identity.hash,
    p_session_hash: hashToken(token),
    p_previous_hash: previous,
  });
  const response = json({ ...data, startInvite: identity.invite });
  if (data.newSession) {
    response.cookies.set(cookie, token, { secure: true, httpOnly: true, sameSite: "lax", path: "/", maxAge: sessionSeconds });
  }
  return response;
}

export async function GET(request: NextRequest) {
  const config = getTelegramConfig();
  if (config.mode !== "telegram") return json({ error: "Telegram пока не настроен." }, 503);
  const session = sessionHash(request);
  if (!session) return json({ error: messages.invalid_session }, 401);

  try {
    return json(await callDatabase(config, "vmeste_execute", { p_session: session, p_action: "read", p_args: {} }));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: NextRequest) {
  const config = getTelegramConfig();
  if (config.mode !== "telegram") return json({ error: "Telegram пока не настроен." }, 503);
  if (request.headers.get("origin") !== request.nextUrl.origin
    || request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return json({ error: messages.forbidden }, 403);
  }

  let input;
  try {
    const body = await request.text();
    if (body.length > 12_000) return json({ error: messages.invalid_command }, 413);
    input = object(JSON.parse(body));
  } catch {
    return json({ error: messages.invalid_command }, 400);
  }
  if (!input) return json({ error: messages.invalid_command }, 400);

  try {
    if (input.action === "signIn") return await signIn(request, config, input);
    const session = sessionHash(request);
    if (!session) return json({ error: messages.invalid_session }, 401);
    const command = readCommand(input);
    if (!command) return json({ error: messages.invalid_command }, 400);
    const invite = command.action === "createInvite" ? randomBytes(24).toString("hex") : null;
    const args = command.action === "joinFamily" ? { memberName: command.memberName, codeHash: hashToken(command.code) }
      : invite ? { codeHash: hashToken(invite) } : command;
    const taskAction = command.action === "saveTask" || command.action === "remindTask";
    const seriesAction = command.action === "saveSeries" || command.action === "setSeriesWatched"
      || (command.action === "remove" && command.list === "series");
    const procedure = taskAction ? "vmeste_task_notification" : seriesAction ? "vmeste_series" : "vmeste_execute";
    const { notification, ...data }: { notification?: TaskNotification; [key: string]: unknown } =
      await callDatabase(config, procedure, {
        p_session: session,
        p_action: command.action,
        p_args: args,
      });
    const delivery = notification && await notifyAssignee(config, notification, command.action === "remindTask");
    return json({ ...data, invite, taskNotice: delivery?.message, taskNoticeSent: delivery?.sent });
  } catch (error) {
    return failure(error);
  }
}
