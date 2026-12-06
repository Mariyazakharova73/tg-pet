import { getTelegramConfig } from "@/_app/telegram/server/config";
import { OrganizerPage, TelegramOrganizerPage } from "@/_pages/organizer";

export const dynamic = "force-dynamic";

export default function Page() {
  const config = getTelegramConfig();
  if (config.mode === "unconfigured") {
    return <main className="app-loading">Для подключения Telegram нужны настройки сервера. См. инструкцию в README.</main>;
  }
  if (config.mode === "telegram") return <TelegramOrganizerPage botUsername={config.botUsername} />;
  return <OrganizerPage />;
}
