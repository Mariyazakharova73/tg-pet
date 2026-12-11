import "server-only";

import { isLocalDate } from "@/shared/lib/local-date";
import { openAppButton, telegram } from "./bot-api";
import { chatMenu } from "./chat-menu";
import type { TelegramConfig } from "./config";
import { callDatabase } from "./database";

type Draft = {
  status: "pending" | "confirmed" | "cancelled" | "expired" | "family_required";
  person: string;
  title: string;
  time: string;
  date: string | null;
  companionChosen: boolean;
  companion: string | null;
  members: { id: string; name: string }[];
};

const localClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Astrakhan", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit",
});
const dateLabel = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "UTC", weekday: "short", day: "numeric", month: "long",
});

export function appointmentInput(text: string) {
  const match = /^(\d{1,2}:\d{2})\s+(\S+)\s+(.+)$/u.exec(text.trim().replace(/\s+/gu, " "));
  if (!match) return null;
  const [, inputTime, person, title] = match;
  const time = inputTime.padStart(5, "0");
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) || person.length > 80 || title.length > 120) {
    return { invalid: true } as const;
  }
  return { time, person, title };
}

function draftMessage(config: TelegramConfig, draft: Draft, sourceId: number, page: number) {
  const button = (text: string, action: string) => ({ text, callback_data: `v:${sourceId}:${action}` });
  const cancel = [button("Отмена", "cancel")];
  if (draft.status === "family_required") {
    return {
      text: "Сначала откройте «Вместе» и создайте семью или примите приглашение.",
      reply_markup: { inline_keyboard: [[openAppButton(config)]] },
    };
  }
  const keyboard: ReturnType<typeof button>[][] = [];
  const message = (text: string) => ({ text, reply_markup: { inline_keyboard: keyboard } });
  if (draft.status === "expired") return { text: "Черновик истёк.", reply_markup: chatMenu(config) };
  if (draft.status === "cancelled") return { text: "Приём не сохранён.", reply_markup: chatMenu(config) };

  const summary = `Пациент: ${draft.person}\nВрач или клиника: ${draft.title}\nВремя: ${draft.time}`
    + (draft.date ? `\nДата: ${draft.date.split("-").reverse().join(".")}` : "");

  if (!draft.date) {
    const [today, time] = localClock.format(new Date()).split(" ");
    const first = new Date(`${today}T00:00:00Z`);
    first.setUTCDate(first.getUTCDate() + page * 7);
    for (let offset = 0; offset < 7; offset++) {
      const date = first.toISOString().slice(0, 10);
      if (date !== today || draft.time > time) {
        keyboard.push([button(dateLabel.format(first), `date:${date}`)]);
      }
      first.setUTCDate(first.getUTCDate() + 1);
    }
    const navigation = [];
    if (page > 0) navigation.push(button("← Неделя", `week:${page - 1}`));
    if (page < 104) navigation.push(button("Неделя →", `week:${page + 1}`));
    keyboard.push(navigation, cancel);
    return message(`${summary}\n\nНа какую дату запланирован приём?`);
  }

  if (!draft.companionChosen) {
    const lastPage = Math.max(0, Math.ceil(draft.members.length / 8) - 1);
    const currentPage = Math.min(page, lastPage);
    keyboard.push(...draft.members.slice(currentPage * 8, (currentPage + 1) * 8)
      .map(({ id, name }) => [button(name, `companion:${id}`)]));
    const navigation = [];
    if (currentPage > 0) navigation.push(button("← Назад", `members:${currentPage - 1}`));
    if (currentPage < lastPage) navigation.push(button("Ещё →", `members:${currentPage + 1}`));
    if (navigation.length) keyboard.push(navigation);
    keyboard.push([button("Без сопровождающего", "companion:none")], cancel);
    return message(`${summary}\n\nКто будет сопровождать пациента?`);
  }

  const details = `${summary}\nСопровождающий: ${draft.companion ?? "не выбран"}`;
  if (draft.status === "confirmed") {
    return { text: `Приём сохранён.\n\n${details}`, reply_markup: chatMenu(config) };
  }
  keyboard.push([button("Подтвердить", "confirm"), ...cancel]);
  return message(`Добавить приём в общий список семьи?\n\n${details}`);
}

export async function prepareAppointment(
  config: TelegramConfig, chatId: number, messageId: number, input: NonNullable<ReturnType<typeof appointmentInput>>,
) {
  const payload = "invalid" in input
    ? { text: "Проверьте время, имя и название врача. Пример: 13:00 Дима стоматолог." }
    : draftMessage(config, await callDatabase(config, "vmeste_telegram_appointment", {
      p_telegram_id: chatId, p_message_id: messageId, p_action: "prepare",
      p_patient: input.person, p_title: input.title, p_time: input.time,
    }), messageId, 0);
  const response = await telegram(config, "sendMessage", { chat_id: chatId, ...payload });
  if (!response.ok) throw new Error("Telegram did not accept the appointment draft");
}

export async function resolveAppointment(
  config: TelegramConfig, chatId: number, messageId: number, callbackId: string, data: string,
) {
  const match = /^v:(\d{1,15}):(date|week|members|companion|confirm|cancel)(?::([^:]+))?$/.exec(data);
  if (!match) return;
  const [, source, action, value] = match;
  const paging = action === "week" || action === "members";
  if (action === "date" && !isLocalDate(value)) return;
  if (action === "companion" && !/^(?:none|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/.test(value ?? "")) return;
  if (paging && !/^\d{1,6}$/.test(value ?? "")) return;
  const page = paging ? Number(value) : 0;
  if (action === "week" && page > 104) return;

  const draft: Draft = await callDatabase(config, "vmeste_telegram_appointment", {
    p_telegram_id: chatId, p_message_id: Number(source), p_action: paging ? "read" : action, p_value: value ?? null,
  });
  await Promise.allSettled([
    telegram(config, "answerCallbackQuery", {
      callback_query_id: callbackId,
      ...(draft.status === "confirmed" ? { text: "Приём сохранён." } : {}),
    }),
    telegram(config, "editMessageText", {
      chat_id: chatId, message_id: messageId,
      ...draftMessage(config, draft, Number(source), page),
    }),
  ]);
}
