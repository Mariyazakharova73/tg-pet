import { openAppButton } from "./bot-api";
import type { TelegramConfig } from "./config";

export const chatPrompts = {
  purchase: "Напишите, что купить. Например: молоко, хлеб и сыр.",
  appointment: "Напишите время, имя пациента и к кому он идёт. Например: 13:00 Дима стоматолог.",
} as const;

export function chatMenu(config: TelegramConfig) {
  return { inline_keyboard: [
    [
      { text: "Покупка", callback_data: "menu:purchase" },
      { text: "Приём", callback_data: "menu:appointment" },
    ],
    [openAppButton(config)],
  ] };
}
