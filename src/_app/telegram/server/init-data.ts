import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { invitationCodePattern } from "@/_pages/organizer/model/organizer-command";

export function verifyTelegramInitData(initData: string, botToken: string, now = Date.now()) {
  const params = new URLSearchParams(initData);
  const keys = [...params.keys()];
  if (new Set(keys).size !== keys.length || [...params].some(([key, value]) => !/^[a-z_]+$/.test(key) || /[\r\n]/.test(value))) return null;

  const hash = params.get("hash");
  if (!hash || !/^[a-f0-9]{64}$/.test(hash)) return null;
  params.delete("hash");
  params.sort();

  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const checked = [...params].map(([key, value]) => `${key}=${value}`).join("\n");
  const expected = createHmac("sha256", secret).update(checked).digest();
  if (!timingSafeEqual(expected, Buffer.from(hash, "hex"))) return null;

  const authDate = Number(params.get("auth_date"));
  const age = Math.floor(now / 1000) - authDate;
  if (!Number.isSafeInteger(authDate) || age < -30 || age > 300) return null;

  try {
    const user: unknown = JSON.parse(params.get("user") ?? "");
    if (typeof user !== "object" || user === null || !("id" in user) || typeof user.id !== "number"
      || !Number.isSafeInteger(user.id) || user.id <= 0) return null;
    const name = "first_name" in user && typeof user.first_name === "string" ? user.first_name : "";
    const start = params.get("start_param");

    return {
      telegramId: String(user.id),
      name: name.trim().slice(0, 50) || "Участник",
      hash,
      invite: start && invitationCodePattern.test(start) ? start : null,
    };
  } catch {
    return null;
  }
}
