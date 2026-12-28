import "@fontsource-variable/sofia-sans";
import "@fontsource-variable/sofia-sans-condensed";
import "./globals.css";

export const metadata = {
  title: "Berlino coi mezzi",
  description:
    "Come spostarsi con U-Bahn, S-Bahn, tram e bus tra i luoghi di interesse di Berlino.",
};

export const viewport = {
  colorScheme: "light dark",
  themeColor: "#1a5552",
};

export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
