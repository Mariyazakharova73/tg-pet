import "server-only";

import { openAppButton, telegram } from "./bot-api";
import type { TelegramConfig } from "./config";

export type TaskNotification = { unlinked: true } | { chatId: string; title: string; date: string };

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
});

export async function notifyAssignee(config: TelegramConfig, notification: TaskNotification, reminder: boolean) {
  if ("unlinked" in notification) return "Не удалось отправить уведомление. Ответственный ещё не подключил Telegram.";

  const failure = "Не удалось подтвердить отправку в Telegram.";
  try {
    const title = notification.title.replace(/\s+/gu, " ");
    const date = dateFormat.format(new Date(`${notification.date}T00:00:00Z`));
    const intro = reminder ? "Напоминание о вашем деле" : "Вам назначено дело";
    const response = await telegram(config, "sendMessage", {
      chat_id: notification.chatId,
      text: `${intro} «${title}». Срок — ${date}.`,
      link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [[openAppButton(config)]] },
    });
    if (response.ok) return reminder ? "Напоминание отправлено в Telegram." : "Ответственному отправлено уведомление в Telegram.";
    if (response.status === 403 || response.status === 400) {
      return "Бот не смог написать ответственному. Попросите его разрешить уведомления в Telegram.";
    }
    return failure;
  } catch {
    return failure;
  }
}
