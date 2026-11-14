import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "喵玄子 CatOracle",
  description:
    "写下日期和问题，摇签、掷钱、翻牌。在「请神」配置自己的模型，阅读当次作法的解读；未配置时可体验本地示例。仅供娱乐。",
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
