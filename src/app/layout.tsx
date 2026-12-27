import type { Metadata, Viewport } from "next";
import { GAME_NAME, HOST_NAMES } from "@/lib/game/identity";
import "./globals.css";

export const metadata: Metadata = {
  title: GAME_NAME,
  description: `推门走进${GAME_NAME}，找${HOST_NAMES.lot}摇签，跟${HOST_NAMES.coins}掷铜钱，或请${HOST_NAMES.tarot}翻塔罗。本项目开源，核心玩法采用纯前端实现，仅供娱乐，不以营利为目的。`,
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#f4efe6" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
