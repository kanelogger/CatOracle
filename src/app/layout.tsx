import type { Metadata, Viewport } from "next";
import "lxgw-wenkai-screen-webfont/lxgwwenkaigbscreen.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "喵玄子 CatOracle · demo v0.1",
  description:
    "摇一支猫签、掷六次铜钱、翻一张塔罗，让猫道士用紫微斗数、奇门遁甲、梅花易数、占星术与塔罗牌，替你看看某人某天的吉凶。自带模型 API Key，仅供娱乐。",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#0c1230" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
