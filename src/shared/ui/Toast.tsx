"use client";

import { AlertCircle, CircleCheck } from "lucide-react";

export function Toast({ message, warning = false }: { message: string; warning?: boolean }) {
  const Icon = warning ? AlertCircle : CircleCheck;
  return (
    <div className={warning ? "toast toast-warning" : "toast"} role="status">
      <Icon aria-hidden="true" size={18} />
      <span>{message}</span>
    </div>
  );
}
