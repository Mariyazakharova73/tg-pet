import { timingSafeEqual } from "node:crypto";
import { getTelegramConfig } from "@/_app/telegram/server/config";
import { callDatabase } from "@/_app/telegram/server/database";

type Reminder = { chat_id: string; appointment_time: string };

function authorized(request: Request, secret: string) {
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || !authorized(request, secret)) return new Response(null, { status: 401 });

  const config = getTelegramConfig();
  if (config.mode !== "telegram") return new Response(null, { status: 503 });

  let reminders: Reminder[];
  try {
    reminders = await callDatabase(config, "vmeste_claim_appointment_reminders", {});
  } catch {
    return new Response(null, { status: 503 });
  }

  const sent = await Promise.all(reminders.map(async (reminder) => {
    try {
      const response = await fetch(`https://api.telegram.org/bot${config.botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: reminder.chat_id,
          text: `«Вместе» напоминает: сегодня приём в ${reminder.appointment_time}. Вы указаны как сопровождающий.`,
        }),
        signal: AbortSignal.timeout(8_000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }));
  const failed = sent.filter((success) => !success).length;
  return Response.json({ sent: sent.length - failed, failed }, { status: failed ? 502 : 200 });
}
