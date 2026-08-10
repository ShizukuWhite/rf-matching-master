import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RF Matching Master · 50 Ω 射频阻抗匹配工作台",
  description: "动态器件链、ABCD 矩阵级联、智能匹配建议与交互式 Smith Chart。",
  applicationName: "RF Matching Master",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
  openGraph: {
    title: "RF Matching Master",
    description: "动态器件链、ABCD 矩阵级联、智能匹配建议与交互式 Smith Chart。",
    type: "website",
    locale: "zh_CN",
  },
  twitter: {
    card: "summary",
    title: "RF Matching Master",
    description: "50 Ω 射频阻抗匹配与 Smith Chart 工作台",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
