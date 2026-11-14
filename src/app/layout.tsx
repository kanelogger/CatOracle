import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "喵玄子 CatOracle · demo v0.5",
  description:
    "写下日期和问题，在浏览器里摇签、掷钱、翻牌，并阅读与当次结果一致的本地示例签。不调用模型，仅供娱乐。",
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
