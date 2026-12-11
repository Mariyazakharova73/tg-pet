"use client";

import Script from "next/script";
import { useTelegramOrganizer } from "../model/useTelegramOrganizer";
import { OrganizerView } from "./OrganizerView";
import { TelegramFamilySetup } from "./TelegramFamilySetup";
import { TelegramInvite } from "./TelegramInvite";
import { TelegramReminderPermission } from "./TelegramReminderPermission";

type TelegramWindow = Window & { Telegram?: { WebApp?: { initData?: string; ready: () => void } } };

export function TelegramOrganizerPage({ botUsername }: { botUsername: string }) {
  const { state, connect, run, send, organizer, syncError, taskNotice } = useTelegramOrganizer();

  function start() {
    const app = (window as TelegramWindow).Telegram?.WebApp;
    app?.ready();
    void connect(app?.initData);
  }

  return (
    <>
      <Script src="https://telegram.org/js/telegram-web-app.js" onReady={start} onError={() => void connect()} />
      {state.phase === "loading" && <main className="app-loading">Открываем «Вместе»…</main>}
      {state.phase === "error" && (
        <main className="connection-screen">
          <section className="connection-card">
            <h1>Вместе</h1>
            <p role="alert">{state.message}</p>
            <a href={`https://t.me/${botUsername}?startapp`}>Открыть в Telegram</a>
          </section>
        </main>
      )}
      {state.phase === "ready" && (state.snapshot.data ? (
        <OrganizerView
          organizer={organizer}
          syncError={syncError}
          taskNotice={taskNotice}
          cloudSettings={{
            editableFamily: state.snapshot.isFamilyOwner,
            editableMembers: state.snapshot.managedMembers,
            reminderMembers: state.snapshot.reminderMembers,
            reminderPermission: state.snapshot.reminderMembers && <TelegramReminderPermission botUsername={botUsername} />,
            invite: state.snapshot.isFamilyOwner && <TelegramInvite botUsername={botUsername} createInvite={async () => {
              const { invite } = await send({ action: "createInvite" });
              if (!invite) throw new Error("Ссылка не получена. Попробуйте ещё раз.");
              return invite;
            }} />,
          }}
        />
      ) : (
        <TelegramFamilySetup
          defaultName={state.snapshot.accountName}
          invite={state.snapshot.startInvite}
          onSubmit={run}
          syncError={syncError}
        />
      ))}
    </>
  );
}
