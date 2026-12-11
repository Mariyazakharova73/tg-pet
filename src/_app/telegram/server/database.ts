import "server-only";

import type { TelegramConfig } from "./config";

export class DatabaseError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}

export async function callDatabase(
  config: TelegramConfig,
  procedure: "vmeste_sign_in" | "vmeste_execute" | "vmeste_task_notification"
    | "vmeste_claim_appointment_reminders" | "vmeste_telegram_purchase_batch" | "vmeste_telegram_appointment" | "vmeste_series",
  params: Record<string, unknown>,
) {
  const response = await fetch(`${config.supabaseUrl}/rest/v1/rpc/${procedure}`, {
    method: "POST",
    headers: { apikey: config.supabaseKey, "Content-Type": "application/json" },
    body: JSON.stringify(params),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new DatabaseError(response.status, typeof result.message === "string" ? result.message : "");
  }
  return result;
}
