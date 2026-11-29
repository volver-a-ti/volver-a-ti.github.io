"use client";
import { registrar } from "./eventos";

/** Inicia un pago en Stripe Checkout. Devuelve un mensaje de error o redirige. */
export async function pagar(cuerpo: { tipo: "plan"; plan: "plus" | "premium"; intervalo: "mes" | "anio" } | { tipo: "reto"; retoId: string }): Promise<string | null> {
  registrar("iniciar_pago", { tipo: cuerpo.tipo, ...(cuerpo.tipo === "plan" ? { plan: cuerpo.plan, intervalo: cuerpo.intervalo } : {}) });
  try {
    const r = await fetch("/api/stripe/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
    const j = await r.json();
    if (!r.ok || !j.url) return j.error ?? "No se pudo iniciar el pago.";
    location.href = j.url;
    return null;
  } catch { return "No se pudo conectar. Revisa tu conexión."; }
}
