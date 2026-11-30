"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";

type P = { id: string; nombre: string; descripcion: string; precio_mensual_cents: number | null; precio_anual_cents: number | null; stripe_price_mensual: string | null; stripe_price_anual: string | null; beneficios: string[]; activo: boolean };
type A = { acompanamiento_incluye_premium: boolean; acompanamiento_url: string; crisis_texto: string; crisis_lineas: { pais: string; nombre: string; telefono: string }[]; aviso_medico: string } | null;

export function Planes({ planes, ajustes, stripe }: { planes: P[]; ajustes: A; stripe: boolean }) {
  const sb = supabaseNavegador(); const router = useRouter();
  const [ps, setPs] = useState(planes); const [aj, setAj] = useState(ajustes); const [estado, setEstado] = useState("");
  const pon = (i: number, k: keyof P, v: unknown) => setPs(ps.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
  const usd = (c: number | null) => (c === null ? "" : String(c / 100));
  const cents = (v: string) => (v === "" ? null : Math.round(Number(v) * 100));
  return (
    <>
      {!stripe && <p className="aviso">Stripe no está configurado en este entorno (faltan STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET). Los precios se guardan pero no se puede cobrar.</p>}
      <p className="aviso">Cambiar el precio aquí no cambia el precio en Stripe: crea un precio nuevo en Stripe y pega su identificador (price_…). Las suscripciones existentes mantienen su precio.</p>
      {ps.filter((p) => p.id !== "gratis").map((p) => { const i = ps.indexOf(p); return (
        <section key={p.id} className="tarjeta pila">
          <div className="fila entre"><h3>{p.nombre}</h3><label className="fila" style={{ flexDirection: "row", gap: 6 }}><input type="checkbox" checked={p.activo} onChange={(e) => pon(i, "activo", e.target.checked)} />Activo</label></div>
          <label>Descripción<input type="text" value={p.descripcion} onChange={(e) => pon(i, "descripcion", e.target.value)} /></label>
          <div className="fila">
            <label className="crece">Precio mensual (USD)<input type="number" step="0.01" value={usd(p.precio_mensual_cents)} onChange={(e) => pon(i, "precio_mensual_cents", cents(e.target.value))} /></label>
            <label className="crece">Precio anual (USD)<input type="number" step="0.01" value={usd(p.precio_anual_cents)} onChange={(e) => pon(i, "precio_anual_cents", cents(e.target.value))} /></label>
          </div>
          <div className="fila">
            <label className="crece">Stripe · precio mensual<input type="text" placeholder="price_…" value={p.stripe_price_mensual ?? ""} onChange={(e) => pon(i, "stripe_price_mensual", e.target.value || null)} /></label>
            <label className="crece">Stripe · precio anual<input type="text" placeholder="price_…" value={p.stripe_price_anual ?? ""} onChange={(e) => pon(i, "stripe_price_anual", e.target.value || null)} /></label>
          </div>
          <label>Beneficios (uno por línea)<textarea style={{ minHeight: 100 }} value={p.beneficios.join("\n")} onChange={(e) => pon(i, "beneficios", e.target.value.split("\n"))} /></label>
        </section>); })}
      {aj && (
        <section className="tarjeta pila">
          <h3>Ajustes generales</h3>
          <label className="fila" style={{ flexDirection: "row", gap: 6 }}><input type="checkbox" checked={aj.acompanamiento_incluye_premium} onChange={(e) => setAj({ ...aj, acompanamiento_incluye_premium: e.target.checked })} />Las clientas 1:1 activas tienen Premium incluido</label>
          <label>Dirección de la app del Método Volver a Ti (1:1)<input type="url" value={aj.acompanamiento_url} onChange={(e) => setAj({ ...aj, acompanamiento_url: e.target.value })} /></label>
          <label>Aviso médico<textarea style={{ minHeight: 60 }} value={aj.aviso_medico} onChange={(e) => setAj({ ...aj, aviso_medico: e.target.value })} /></label>
          <label>Texto de apoyo en crisis<textarea style={{ minHeight: 80 }} value={aj.crisis_texto} onChange={(e) => setAj({ ...aj, crisis_texto: e.target.value })} /></label>
          <label>Líneas de ayuda (una por línea: País | Nombre del servicio | Teléfono). Verifica cada número antes de publicarlo.
            <textarea style={{ minHeight: 100 }} value={aj.crisis_lineas.map((l) => `${l.pais} | ${l.nombre} | ${l.telefono}`).join("\n")}
              onChange={(e) => setAj({ ...aj, crisis_lineas: e.target.value.split("\n").map((l) => { const [pais = "", nombre = "", telefono = ""] = l.split("|").map((x) => x.trim()); return { pais, nombre, telefono }; }) })} /></label>
        </section>
      )}
      <div className="fila"><button className="boton" onClick={async () => {
        setEstado("Guardando…");
        for (const p of ps) { const { error } = await sb.from("planes").update({ ...p, beneficios: p.beneficios.map((b) => b.trim()).filter(Boolean) }).eq("id", p.id); if (error) { setEstado(`Error: ${error.message}`); return; } }
        if (aj) { const { error } = await sb.from("ajustes_app").update({ ...aj, crisis_lineas: aj.crisis_lineas.filter((l) => l.telefono) }).eq("id", 1); if (error) { setEstado(`Error: ${error.message}`); return; } }
        setEstado("Guardado ✓"); router.refresh();
      }}>Guardar todo</button><span className="mini">{estado}</span></div>
    </>
  );
}
