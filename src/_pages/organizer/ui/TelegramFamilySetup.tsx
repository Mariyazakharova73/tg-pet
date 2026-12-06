"use client";

import type { FormEvent } from "react";
import { formText } from "@/shared/lib/form-text";
import { useAsyncAction } from "@/shared/lib/useAsyncAction";
import { Button } from "@/shared/ui";
import type { OrganizerCommand } from "../model/organizer-command";

type Props = {
  defaultName: string;
  invite: string | null;
  onSubmit: (command: OrganizerCommand) => Promise<void>;
  syncError: string;
};

export function TelegramFamilySetup({ defaultName, invite, onSubmit, syncError }: Props) {
  const saving = useAsyncAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const memberName = formText(form, "memberName");
    const name = formText(form, "familyName");
    void saving.run(() => onSubmit(invite ? { action: "joinFamily", code: invite, memberName }
      : { action: "createFamily", name, memberName }));
  }

  return (
    <main className="connection-screen">
      <section className="connection-card">
        <h1>{invite ? "Вступить в семью" : "Создать семью"}</h1>
        <p>{invite ? "Укажите имя и подтвердите приглашение." : "Создайте семью или откройте ссылку-приглашение от близкого."}</p>
        <form onSubmit={submit}>
          {!invite && <label className="organizer-field">Название семьи<input name="familyName" maxLength={70} required /></label>}
          <label className="organizer-field">Ваше имя<input name="memberName" defaultValue={defaultName} maxLength={50} required /></label>
          {(saving.error || syncError) && <p className="form-error" role="alert">{saving.error || syncError}</p>}
          <div className="modal-actions">
            <Button type="submit" disabled={saving.pending}>{invite ? "Принять приглашение" : "Создать семью"}</Button>
          </div>
        </form>
      </section>
    </main>
  );
}
