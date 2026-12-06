const shortDate = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" });
const fullDate = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" });

export function localDate(offset = 0, reference = new Date()) {
  const date = new Date(reference);
  date.setDate(date.getDate() + offset);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function formatLocalDate(value: string) {
  if (value === localDate()) return "Сегодня";
  if (value === localDate(1)) return "Завтра";
  return shortDate.format(new Date(`${value}T12:00:00`));
}

export function formatToday() {
  const label = fullDate.format(new Date());
  return label[0].toLocaleUpperCase("ru-RU") + label.slice(1);
}

export function isLocalDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
