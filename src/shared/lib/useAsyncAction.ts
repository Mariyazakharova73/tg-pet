"use client";

import { useRef, useState } from "react";

export function useAsyncAction() {
  const active = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => void | Promise<void>) {
    if (active.current) return;
    active.current = true;
    setPending(true);
    setError("");

    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось выполнить действие.");
    } finally {
      active.current = false;
      setPending(false);
    }
  }

  function close(action: () => void) {
    if (!active.current) action();
  }

  return { pending, error, run, close };
}
