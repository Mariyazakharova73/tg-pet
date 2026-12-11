"use client";

import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { readTheme, themeCookieName, type Theme } from "@/shared/model/theme";

const options = [
  { value: "dark", label: "Тёмная", Icon: Moon },
  { value: "light", label: "Светлая", Icon: Sun },
] as const;

export function ThemeSettings() {
  const [theme, setTheme] = useState(() => readTheme(
    typeof document === "undefined" ? undefined : document.documentElement.dataset.theme,
  ));

  function choose(value: Theme) {
    setTheme(value);
    document.documentElement.dataset.theme = value;
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${themeCookieName}=${value}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  }

  return (
    <fieldset className="theme-settings">
      <legend>Тема оформления</legend>
      <div className="theme-options">
        {options.map(({ value, label, Icon }) => (
          <label key={value} className="theme-option">
            <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => choose(value)} />
            <Icon size={16} aria-hidden="true" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
