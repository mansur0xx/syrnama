export const metadata = {
  title: "Syrnama — Smart City Decision Support",
  description: "Система поддержки решений для акимата Кызылорды",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
