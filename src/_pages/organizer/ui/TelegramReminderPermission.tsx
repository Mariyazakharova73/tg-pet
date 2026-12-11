"use client";

import { useState } from "react";
import { Button } from "@/shared/ui";

type TelegramWindow = Window & {
  Telegram?: { WebApp?: { isVersionAtLeast?: (version: string) => boolean; requestWriteAccess?: (callback: (allowed: boolean) => void) => void } };
};

export function TelegramReminderPermission({ botUsername }: { botUsername: string }) {
  const [message, setMessage] = useState("");

  function enable() {
    const app = (window as TelegramWindow).Telegram?.WebApp;
    if (!app?.requestWriteAccess || !app.isVersionAtLeast?.("6.9")) {
      setMessage("Откройте чат с ботом и нажмите «Запустить» или отправьте /start.");
      return;
    }
    app.requestWriteAccess((allowed) => {
      setMessage(allowed ? "Telegram разрешил боту отправлять уведомления." : "Telegram не получил разрешение на сообщения.");
    });
  }

  return (
    <section className="invite-panel" aria-label="Уведомления о делах и приёмах">
      <Button variant="secondary" onClick={enable}>Разрешить уведомления в Telegram</Button>
      <p className="field-hint" role="status">{message}</p>
      <a href={`https://t.me/${botUsername}`}>Открыть чат с ботом</a>
    </section>
  );
}
