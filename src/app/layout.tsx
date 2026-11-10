import type { Metadata } from "next";
import "@fontsource-variable/nunito";
import "./globals.css";

export const metadata: Metadata = {
  title: "喵知未来 CatOracle · 把心事交给猫",
  description:
    "一间由猫咪值班的 AI 占卜小铺。用五种术数的意象聊聊未来，带上自己的模型 API Key，即可开问。仅供娱乐。",
  icons: { icon: "/icon.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
