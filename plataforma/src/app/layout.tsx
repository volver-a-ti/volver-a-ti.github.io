import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { Arranque } from "@/components/Arranque";

export const metadata: Metadata = {
  title: { default: "Volver a Ti", template: "%s · Volver a Ti" },
  description: "Bienestar integral, por el Dr. Adam Arévalo. Una app para volver a ti, cuidarte, entenderte y elegirte cada día.",
  applicationName: "Volver a Ti",
  appleWebApp: { capable: true, title: "Volver a Ti", statusBarStyle: "default" },
  icons: { icon: [{ url: "/favicon-32.png", sizes: "32x32" }, { url: "/icon-192.png", sizes: "192x192" }], apple: "/apple-touch-icon.png" },
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#fbf8f2" }, { media: "(prefers-color-scheme: dark)", color: "#0f1a16" }],
};

export default async function Raiz({ children }: { children: React.ReactNode }) {
  const galletas = await cookies();
  let tema = galletas.get("tema")?.value;
  // Modo noche automático: si no eligió un tema, de 21:00 a 6:00 (su hora) la app se vuelve oscura y tranquila
  if (!tema) {
    try {
      const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: galletas.get("tz")?.value || "UTC" }).format(new Date()));
      if (h >= 21 || h < 6) tema = "oscuro";
    } catch { /* zona horaria desconocida */ }
  }
  return (
    <html lang="es" data-tema={tema === "claro" || tema === "oscuro" ? tema : undefined}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400&family=Jost:wght@300;400;500&family=Pinyon+Script&display=swap" />
      </head>
      <body>
        {children}
        <Arranque />
      </body>
    </html>
  );
}
