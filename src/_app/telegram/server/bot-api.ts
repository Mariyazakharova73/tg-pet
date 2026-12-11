import "server-only";

import type { TelegramConfig } from "./config";

export function telegram(
  config: TelegramConfig,
  method: "sendMessage" | "editMessageText" | "answerCallbackQuery",
  params: Record<string, unknown>,
  timeout = 5_000,
) {
  return fetch(`https://api.telegram.org/bot${config.botToken}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(timeout),
  });
}

export function openAppButton(config: TelegramConfig) {
  return { text: "Открыть Вместе", url: `https://t.me/${config.botUsername}?startapp` };
}
