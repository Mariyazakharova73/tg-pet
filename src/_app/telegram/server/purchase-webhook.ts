import "server-only";

import { timingSafeEqual } from "node:crypto";
import { appointmentInput, prepareAppointment, resolveAppointment } from "./appointment-webhook";
import { openAppButton, telegram } from "./bot-api";
import { chatMenu, chatPrompts } from "./chat-menu";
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

type PurchaseDraft =
  | { status: "pending" | "confirmed" | "cancelled"; titles: string[] }
  | { status: "family_required" | "expired" };

const instructions = "Что добавим?";
const missingFamily = "Сначала откройте «Вместе» и создайте семью или примите приглашение.";

function purchaseTitles(text: string, fromPrompt: boolean) {
  const purchase = /^(?:купить|купи)(?:\s*:\s*|\s+)([\s\S]+)$/iu.exec(text.trim())?.[1];
  const list = purchase ?? (fromPrompt ? text : "");
  return list
    .split(/(?:(?<!\d),|,(?!\d)|;|\r?\n)[ \t]*(?:и[ \t]+)?|\s+и\s+/iu)
    .map((title) => title.trim().replace(/\s+/gu, " "))
    .filter(Boolean);
}

function purchaseList(titles: string[]) {
  return titles.length === 1 ? titles[0] : titles.map((title) => `• ${title}`).join("\n");
}

function repliedToPrompt(config: TelegramConfig, message: Record<string, unknown>) {
  const reply = object(message.reply_to_message);
  const sender = object(reply?.from);
  if (sender?.is_bot !== true || typeof sender.username !== "string"
    || sender.username.toLowerCase() !== config.botUsername.toLowerCase()) return;
  if (reply?.text === chatPrompts.purchase) return "purchase";
  if (reply?.text === chatPrompts.appointment) return "appointment";
}

async function askForDetails(config: TelegramConfig, chatId: number, kind: keyof typeof chatPrompts) {
  const response = await telegram(config, "sendMessage", {
    chat_id: chatId, text: chatPrompts[kind],
    reply_markup: {
      force_reply: true,
      input_field_placeholder: kind === "purchase" ? "Молоко, хлеб и сыр" : "13:00 Дима стоматолог",
    },
  });
  if (!response.ok) throw new Error("Telegram did not accept the prompt");
}

async function prepare(config: TelegramConfig, message: Record<string, unknown>) {
  const chatId = privateChatId(message, message.from);
  if (chatId === null || typeof message.text !== "string" || !isPositiveInteger(message.message_id)) return;
  const prompt = message.text.trimStart().startsWith("/") ? undefined : repliedToPrompt(config, message);
  const appointment = prompt === "purchase" ? null : appointmentInput(message.text);
  if (prompt === "appointment" && (!appointment || "invalid" in appointment)) {
    return askForDetails(config, chatId, "appointment");
  }
  if (appointment) return prepareAppointment(config, chatId, message.message_id, appointment);
  const titles = purchaseTitles(message.text, prompt === "purchase");
  let text = instructions;

  if (titles.length > 20) {
    text = "Отправьте до 20 покупок одним сообщением.";
  } else if (titles.some((title) => title.length > 120)) {
    text = "Сократите название покупки до 120 символов и отправьте его снова.";
  } else if (titles.length > 0) {
    const draft: PurchaseDraft = await callDatabase(config, "vmeste_telegram_purchase_batch", {
      p_telegram_id: chatId, p_message_id: message.message_id, p_action: "prepare", p_titles: titles,
    });
    if (draft.status === "family_required") {
      text = missingFamily;
    } else if (draft.status === "pending") {
      text = `Добавить в общий список покупок?\n\n${purchaseList(draft.titles)}`;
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

  const response = await telegram(config, "sendMessage", {
    chat_id: chatId, text,
    reply_markup: text === missingFamily ? { inline_keyboard: [[openAppButton(config)]] } : chatMenu(config),
  });
  if (!response.ok) throw new Error("Telegram did not accept the instructions");
}

async function resolve(config: TelegramConfig, callback: Record<string, unknown>) {
  const message = object(callback.message);
  const chatId = privateChatId(message, callback.from);
  if (chatId === null || !isPositiveInteger(message?.message_id) || typeof callback.id !== "string") return;
  if (callback.data === "menu:purchase" || callback.data === "menu:appointment") {
    const kind = callback.data === "menu:purchase" ? "purchase" : "appointment";
    await askForDetails(config, chatId, kind);
    await telegram(config, "answerCallbackQuery", { callback_query_id: callback.id }).catch(() => undefined);
    return;
  }
  if (typeof callback.data === "string" && callback.data.startsWith("v:")) {
    return resolveAppointment(config, chatId, message.message_id, callback.id, callback.data);
  }
  const data = typeof callback.data === "string" && /^purchase:(\d{1,15}):(confirm|cancel)$/.exec(callback.data);
  if (!data) return;

  const draft: PurchaseDraft = await callDatabase(config, "vmeste_telegram_purchase_batch", {
    p_telegram_id: chatId, p_message_id: Number(data[1]), p_action: data[2],
  });
  let text = "Черновик истёк. Отправьте покупки ещё раз.";
  if (draft.status === "confirmed") {
    text = draft.titles.length === 1
      ? `Покупка добавлена: ${draft.titles[0]}`
      : `Покупки добавлены:\n\n${purchaseList(draft.titles)}`;
  }
  if (draft.status === "cancelled") text = "Добавление отменено.";
  if (draft.status === "family_required") text = missingFamily;

  // The write is already committed. Telegram may reject an old callback or an edit of a deleted message.
  await Promise.allSettled([
    telegram(config, "answerCallbackQuery", {
      callback_query_id: callback.id,
      text: draft.status === "confirmed" && draft.titles.length > 1 ? `Добавлено позиций: ${draft.titles.length}` : text,
    }),
    telegram(config, "editMessageText", {
      chat_id: chatId, message_id: message.message_id, text, reply_markup: chatMenu(config),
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
