const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
const appUrl = URL.canParse(process.argv[2]) ? new URL(process.argv[2]) : null;

if (!botToken || !webhookSecret || !/^[A-Za-z0-9_-]{32,256}$/.test(webhookSecret) || appUrl?.protocol !== "https:") {
  process.exitCode = 1;
  console.error("Укажи HTTPS-адрес приложения и заполни TELEGRAM_BOT_TOKEN и TELEGRAM_WEBHOOK_SECRET в локальном env-файле.");
} else {
  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: new URL("/api/telegram/webhook", appUrl).href,
        secret_token: webhookSecret,
        allowed_updates: ["message", "callback_query"],
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const result = await response.json();
    if (!response.ok || result.ok !== true) throw new Error();
    console.log("Telegram принял адрес вебхука.");
  } catch {
    process.exitCode = 1;
    console.error("Telegram не принял настройки вебхука. Проверь HTTPS-адрес, токен и подключение к интернету.");
  }
}
