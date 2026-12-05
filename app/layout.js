import "./globals.css";
import { INLINE_HEAD_SCRIPT } from "@/lib/client/pageTransition";
import PageTransitions from "@/components/PageTransitions";
import { LangProvider } from "@/lib/lang";

export const metadata = {
  title: "Syrnama — цифровой двойник Кызылорды",
  description: "AI-платформа обращений 109, ЧС и цифрового двойника Кызылорды",
};
export const viewport = { width: "device-width", initialScale: 1, maximumScale: 1, themeColor: "#0b1220" };

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <head><script dangerouslySetInnerHTML={{ __html: INLINE_HEAD_SCRIPT }} /></head>
      <body>
        <LangProvider>
          <PageTransitions />
          {children}
        </LangProvider>
      </body>
    </html>
  );
}
