import "server-only";

import { timingSafeEqual } from "node:crypto";
import { object } from "./commands";
import { getTelegramConfig, type TelegramConfig } from "./config";
import { callDatabase } from "./database";

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function privateChatId(message: Record<string, unknown> | null, sender: unknown) {
  const chat = object(message?.chat);
  const from = object(sender);
  return chat?.type === "private" && isPositiveInteger(chat.id) && chat.id === from?.id && from.is_bot !== true
    ? chat.id : null;
}

function authenticated(request: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!secret) return false;
  const provided = Buffer.from(request.headers.get("x-telegram-bot-api-secret-token") ?? "");
  const expected = Buffer.from(secret);
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

async function telegram(
  config: TelegramConfig,
  method: "sendMessage" | "editMessageText" | "answerCallbackQuery",
  params: Record<string, unknown>,
) {
  return fetch(`https://api.telegram.org/bot${config.botToken}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(5_000),
  });
}

const instructions = "Напишите «Купить молоко», и я предложу добавить покупку в общий список.";
const missingFamily = "Сначала откройте «Вместе» и создайте семью или примите приглашение.";

async function prepare(config: TelegramConfig, message: Record<string, unknown>) {
  const chatId = privateChatId(message, message.from);
  if (chatId === null || typeof message.text !== "string" || !isPositiveInteger(message.message_id)) return;
  const title = /^(?:купить|купи)(?:\s*:\s*|\s+)(.+)$/iu.exec(message.text.trim().replace(/\s+/gu, " "))?.[1]?.trim();
  const appButton = { text: "Открыть Вместе", url: `https://t.me/${config.botUsername}?startapp` };
  let text = instructions;

  if (title && title.length > 120) {
    text = "Сократите название покупки до 120 символов и отправьте его снова.";
  } else if (title) {
    const draft = await callDatabase(config, "vmeste_telegram_purchase_draft", {
      p_telegram_id: chatId, p_message_id: message.message_id, p_action: "prepare", p_title: title,
    });
    if (draft.status === "family_required") {
      text = missingFamily;
    } else if (draft.status === "pending") {
      text = `Добавить в общий список покупок?\n\n${draft.title}`;
      const callbackData = `purchase:${message.message_id}`;
      const response = await telegram(config, "sendMessage", {
        chat_id: chatId, text, reply_markup: { inline_keyboard: [[
          { text: "Подтвердить", callback_data: `${callbackData}:confirm` },
          { text: "Отмена", callback_data: `${callbackData}:cancel` },
        ]] },
      });
      if (!response.ok) throw new Error("Telegram did not accept the draft message");
      return;
    } else {
      return;
    }
  }

  const response = await telegram(config, "sendMessage", { chat_id: chatId, text, reply_markup: { inline_keyboard: [[appButton]] } });
  if (!response.ok) throw new Error("Telegram did not accept the instructions");
}

async function resolve(config: TelegramConfig, callback: Record<string, unknown>) {
  const message = object(callback.message);
  const chatId = privateChatId(message, callback.from);
  const data = typeof callback.data === "string" && /^purchase:(\d{1,15}):(confirm|cancel)$/.exec(callback.data);
  if (chatId === null || !isPositiveInteger(message?.message_id) || typeof callback.id !== "string" || !data) return;

  const draft = await callDatabase(config, "vmeste_telegram_purchase_draft", {
    p_telegram_id: chatId, p_message_id: Number(data[1]), p_action: data[2],
  });
  let text = "Черновик истёк. Отправьте покупку ещё раз.";
  if (draft.status === "confirmed") text = `Покупка добавлена: ${draft.title}`;
  if (draft.status === "cancelled") text = "Добавление отменено.";
  if (draft.status === "family_required") text = missingFamily;

  // The write is already committed. Telegram may reject an old callback or an edit of a deleted message.
  await Promise.allSettled([
    telegram(config, "answerCallbackQuery", {
      callback_query_id: callback.id,
      text: text.slice(0, 200),
    }),
    telegram(config, "editMessageText", {
      chat_id: chatId, message_id: message.message_id, text, reply_markup: { inline_keyboard: [] },
    }),
  ]);
}

export async function POST(request: Request) {
  if (!authenticated(request)) return new Response(null, { status: 401 });
  const config = getTelegramConfig();
  if (config.mode !== "telegram") return new Response(null, { status: 503 });

  const update = object(await request.json().catch(() => null));
  if (!update) return new Response(null, { status: 400 });
  const message = object(update.message);
  const callback = object(update.callback_query);
  try {
    if (message) await prepare(config, message);
    if (callback) await resolve(config, callback);
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
