import type { Metadata, Viewport } from "next";
import { credencialesLocales } from "@/lib/ingreso-automatico";
import Providers from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "LigaMatch",
  description: "Torneos de fútbol y fútbol sala",
  icons: { icon: "/ligamatch-logo.png" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Providers ingresoAutomatico={credencialesLocales() !== null}>{children}</Providers>
      </body>
    </html>
  );
}
