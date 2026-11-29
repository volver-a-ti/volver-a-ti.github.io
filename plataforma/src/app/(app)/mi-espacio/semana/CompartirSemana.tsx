"use client";
import { registrar } from "@/lib/eventos";
import { Icono } from "@/components/Icono";

/** Comparte solo el número de días: nunca emociones, diario ni salud. */
export function CompartirSemana({ dias }: { dias: number }) {
  async function compartir() {
    registrar("compartir_logro", { tipo: "semana" });
    const texto = `Esta semana me cuidé ${dias} ${dias === 1 ? "día" : "días"} con Volver a Ti.`;
    const url = location.origin;
    if (navigator.share) await navigator.share({ title: "Volver a Ti", text: texto, url }).catch(() => {});
    else { await navigator.clipboard.writeText(`${texto} ${url}`).catch(() => {}); alert("Texto copiado"); }
  }
  return <button className="boton linea ancho" onClick={compartir}><Icono n="compartir" t={18} />Compartir mi semana</button>;
}
