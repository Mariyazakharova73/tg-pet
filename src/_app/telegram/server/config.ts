import "server-only";

export function getTelegramConfig() {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const botUsername = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "");
  const supabaseUrl = process.env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const supabaseKey = process.env.SUPABASE_SECRET_KEY?.trim();

  if (!botToken && !botUsername && !supabaseUrl && !supabaseKey) return { mode: "local" } as const;
  if (!botToken || !botUsername || !supabaseUrl || !supabaseKey
    || !/^[A-Za-z0-9_]{5,32}$/.test(botUsername)
    || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(supabaseUrl)
    || !supabaseKey.startsWith("sb_secret_")) {
    return { mode: "unconfigured" } as const;
  }
  return { mode: "telegram", botToken, botUsername, supabaseUrl, supabaseKey } as const;
}

export type TelegramConfig = Extract<ReturnType<typeof getTelegramConfig>, { mode: "telegram" }>;
