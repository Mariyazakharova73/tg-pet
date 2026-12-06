"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { createDemoData } from "./demo-data";
import { parseOrganizerData, type OrganizerData } from "./organizer-data";

const storageKey = "vmeste.organizer.v1";
const dataChanged = "vmeste:organizer-changed";
let sessionSnapshot: string | undefined;

function subscribe(notify: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === storageKey || event.key === null) notify();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(dataChanged, notify);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(dataChanged, notify);
  };
}

function getSnapshot() {
  if (sessionSnapshot !== undefined) return sessionSnapshot;
  try {
    return window.localStorage.getItem(storageKey) ?? "";
  } catch {
    return "";
  }
}

function getServerSnapshot() {
  return null;
}

export function useOrganizerData() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [demoData] = useState(createDemoData);
  const [cannotSave, setCannotSave] = useState(false);
  const data = useMemo(
    () => snapshot === null ? null : parseOrganizerData(snapshot) ?? demoData,
    [snapshot, demoData],
  );

  function update(transform: (data: OrganizerData) => OrganizerData) {
    const current = parseOrganizerData(getSnapshot()) ?? demoData;
    const next = JSON.stringify({ version: 1, ...transform(current) });
    try {
      window.localStorage.setItem(storageKey, next);
      sessionSnapshot = undefined;
      setCannotSave(false);
    } catch {
      sessionSnapshot = next;
      setCannotSave(true);
    }
    window.dispatchEvent(new Event(dataChanged));
  }

  return { data, update, cannotSave };
}
