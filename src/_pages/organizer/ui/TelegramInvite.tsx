"use client";

import { useState } from "react";
import { useAsyncAction } from "@/shared/lib/useAsyncAction";
import { Button } from "@/shared/ui";

type Props = { botUsername: string; createInvite: () => Promise<string> };

export function TelegramInvite({ botUsername, createInvite }: Props) {
  const invitation = useAsyncAction();
  const [link, setLink] = useState("");

  return (
    <section className="invite-panel" aria-label="Приглашение в семью">
      <Button variant="secondary" disabled={invitation.pending} onClick={() => void invitation.run(async () => {
        const code = await createInvite();
        setLink(`https://t.me/${botUsername}?startapp=${code}`);
      })}>
        Создать приглашение
      </Button>
      {link && (
        <label className="organizer-field">
          Ссылка для одного участника на 24 часа
          <input value={link} readOnly onFocus={(event) => event.target.select()} />
        </label>
      )}
      {invitation.error && <p className="form-error" role="alert">{invitation.error}</p>}
    </section>
  );
}
