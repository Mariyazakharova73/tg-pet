export type Theme = "dark" | "light";

export const themeCookieName = "vmeste-theme";

export function readTheme(value: string | undefined): Theme {
  return value === "light" ? "light" : "dark";
}
