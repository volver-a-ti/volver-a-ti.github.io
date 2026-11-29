"use client";
import { useEffect } from "react";

/** Zona horaria (para que «hoy» sea su hoy), registro del service worker (app instalable). */
export function Arranque() {
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && !document.cookie.includes(`tz=${encodeURIComponent(tz)}`)) {
        const primera = !document.cookie.includes("tz=");
        document.cookie = `tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
        if (primera && location.pathname.startsWith("/hoy")) location.reload();
      }
    } catch { /* sin zona horaria: se usa UTC */ }
    if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
