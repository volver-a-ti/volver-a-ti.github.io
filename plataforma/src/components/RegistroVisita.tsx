"use client";
import { useEffect } from "react";
import { registrar } from "@/lib/eventos";
import { hoyISO } from "@/lib/supabase/client";

/** Un evento «abrir_app» por día y dispositivo (alimenta usuarias activas diarias/mensuales). */
export function RegistroVisita() {
  useEffect(() => {
    try {
      const hoy = hoyISO();
      if (localStorage.getItem("vat_visita") === hoy) return;
      localStorage.setItem("vat_visita", hoy);
    } catch { /* sin almacenamiento local: se registra igualmente */ }
    registrar("abrir_app");
  }, []);
  return null;
}
