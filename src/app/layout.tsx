import type { Metadata, Viewport } from "next";
import { GAME_NAME, HOST_NAMES } from "@/lib/game/identity";
import "./globals.css";

export const metadata: Metadata = {
  title: GAME_NAME,
  description: `推门走进${GAME_NAME}，找${HOST_NAMES.lot}摇签，跟${HOST_NAMES.coins}掷铜钱，或请${HOST_NAMES.tarot}翻塔罗。选一位猫仙，聊聊你的心事。仅供娱乐。`,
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
