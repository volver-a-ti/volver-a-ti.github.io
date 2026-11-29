import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { Arranque } from "@/components/Arranque";

export const metadata: Metadata = {
  title: { default: "Volver a Ti", template: "%s · Volver a Ti" },
  description: "Bienestar femenino integral, por el Dr. Adam Arévalo. Una app para volver a ti, cuidarte, entenderte y elegirte cada día.",
  applicationName: "Volver a Ti",
  appleWebApp: { capable: true, title: "Volver a Ti", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#fbf8f2" }, { media: "(prefers-color-scheme: dark)", color: "#0f1a16" }],
};

export default async function Raiz({ children }: { children: React.ReactNode }) {
  const tema = (await cookies()).get("tema")?.value;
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
