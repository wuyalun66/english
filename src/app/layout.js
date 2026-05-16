import "./globals.css";

export const metadata = {
  title: "English Daily",
  description: "English Daily 的 Next.js 练习应用。",
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
