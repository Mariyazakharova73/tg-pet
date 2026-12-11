import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { readTheme, themeCookieName } from "@/shared/model/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "Вместе — семейный органайзер",
  description: "Покупки, дела и приёмы в одном семейном пространстве",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const theme = readTheme((await cookies()).get(themeCookieName)?.value);
  return (
    <html lang="ru" data-theme={theme}>
      <body>{children}</body>
    </html>
  );
}
