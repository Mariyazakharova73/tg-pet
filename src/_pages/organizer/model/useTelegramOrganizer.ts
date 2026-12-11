"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { OrganizerCommand } from "./organizer-command";
import type { OrganizerController } from "./organizer-controller";
import { requestTelegram, TelegramRequestError, type TelegramSnapshot } from "./telegram-api";

type State = { phase: "loading" } | { phase: "error"; message: string } | { phase: "ready"; snapshot: TelegramSnapshot };

export function useTelegramOrganizer() {
  const [state, setState] = useState<State>({ phase: "loading" });
  const [syncError, setSyncError] = useState("");
  const [taskNotice, setTaskNotice] = useState("");
  const revision = useRef(0);
  const pendingWrites = useRef(0);
  const latestRead = useRef(0);
  const starting = useRef(false);
  const ready = state.phase === "ready";

  const connect = useCallback(async (initData?: string) => {
    if (starting.current) return;
    starting.current = true;
    setState({ phase: "loading" });
    try {
      const snapshot = await requestTelegram(initData ? { action: "signIn", initData } : undefined);
      setState({ phase: "ready", snapshot });
    } catch (reason) {
      setState({ phase: "error", message: reason instanceof Error ? reason.message : "Не удалось открыть «Вместе»." });
    } finally {
      starting.current = false;
    }
  }, []);

  const refresh = useCallback(async () => {
    if (pendingWrites.current) return;
    const version = revision.current;
    const reading = ++latestRead.current;
    const current = () => revision.current === version && latestRead.current === reading;

    try {
      const snapshot = await requestTelegram();
      if (!current()) return;
      setSyncError("");
      setState((previous) => previous.phase === "ready"
        ? { phase: "ready", snapshot: { ...snapshot, startInvite: previous.snapshot.startInvite } }
        : previous);
    } catch (reason) {
      if (!current() || !(reason instanceof TelegramRequestError)) return;
      if (reason.status === 401) {
        setState({ phase: "error", message: reason.message });
      } else {
        setSyncError("Не удалось обновить списки. Связь будет проверена снова.");
      }
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    const check = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const interval = window.setInterval(check, 15_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", check);
    };
  }, [ready, refresh]);

  // Keep command responses in order, even when two controls are used in a row.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  function send(command: OrganizerCommand) {
    pendingWrites.current++;
    revision.current++;
    const result = queue.current.then(async () => {
      try {
        const snapshot = await requestTelegram(command);
        setState((previous) => previous.phase === "ready"
          ? {
            phase: "ready",
            snapshot: {
              ...snapshot,
              startInvite: snapshot.data ? null : previous.snapshot.startInvite,
            },
          }
          : previous);
        setSyncError("");
        return snapshot;
      } catch (reason) {
        if (reason instanceof TelegramRequestError && reason.status === 401) {
          setState({ phase: "error", message: reason.message });
        }
        throw reason;
      } finally {
        pendingWrites.current--;
      }
    });
    queue.current = result.catch(() => undefined);
    return result;
  }

  const run = async (command: OrganizerCommand) => { await send(command); };
  async function notify(command: Extract<OrganizerCommand, { action: "saveTask" | "remindTask" }>) {
    setTaskNotice("");
    const snapshot = await send(command);
    if (snapshot.taskNotice) {
      setTaskNotice(command.action === "saveTask" ? `Дело сохранено. ${snapshot.taskNotice}` : snapshot.taskNotice);
    }
  }

  const organizer: OrganizerController = {
    data: state.phase === "ready" ? state.snapshot.data : null,
    cannotSave: false,
    saveItem: (details, id) => run({ action: "saveItem", details, id }),
    saveTask: (details, id) => notify({ action: "saveTask", details, id }),
    remindTask: (id) => notify({ action: "remindTask", id }),
    saveAppointment: (details, id) => run({ action: "saveAppointment", details, id }),
    saveSeries: (title, id) => run({ action: "saveSeries", title, id }),
    setSeriesWatched: (id, watched) => run({ action: "setSeriesWatched", id, watched }),
    toggleItem: (id) => run({ action: "toggleItem", id }),
    toggleTask: (id) => run({ action: "toggleTask", id }),
    remove: (list, id) => run({ action: "remove", list, id }),
    saveFamily: (family) => run({ action: "saveFamily", family }),
  };

  return { state, connect, run, send, organizer, syncError, taskNotice };
}
