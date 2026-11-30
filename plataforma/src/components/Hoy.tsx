"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador, hoyISO } from "@/lib/supabase/client";
import { ANIMOS, EMOCIONES } from "@/lib/catalogo";
import { registrar } from "@/lib/eventos";
import { Icono } from "./Icono";
import type { Contenido } from "@/lib/datos";
import { Necesito } from "@/app/(app)/bienestar/necesito/Necesito";

// Esferas de color en lugar de emojis: de la niebla gris (difícil) al champán luminoso (muy bien)
export const ESFERAS = [
  "radial-gradient(circle at 35% 30%, #dcd8d4, #8a8783)",
  "radial-gradient(circle at 35% 30%, #e9dfd2, #ad9a84)",
  "radial-gradient(circle at 35% 30%, #eef0e6, #b4bea4)",
  "radial-gradient(circle at 35% 30%, #e6efe8, #8fa89a)",
  "radial-gradient(circle at 35% 30%, #f7eed9, #c2a46e)",
];

// Necesidad sugerida según el ánimo elegido
const SUGERENCIA: Record<number, string> = { 1: "descansar", 2: "dejar-de-pensar", 3: "conectar", 4: "momento", 5: "conectar" };
// Las tres necesidades más probables según el ánimo (el resto, en «Más opciones»)
const PRIORIDAD: Record<number, string[]> = {
  1: ["descansar", "llorar", "escuchada"], 2: ["dejar-de-pensar", "descansar", "claridad"], 3: ["conectar", "claridad", "momento"],
  4: ["momento", "motivacion", "conectar"], 5: ["conectar", "motivacion", "momento"],
};

/**
 * Un solo gesto: elige su esfera → se guarda al instante → la app responde con la acción adecuada.
 * Ponerle nombre a la emoción queda como opción.
 */
export function CheckinAnimo({ previo, contenidos, nivel }: { previo: { animo: number; emociones: string[] } | null; contenidos: Contenido[]; nivel: number }) {
  const sb = supabaseNavegador();
  const [animo, setAnimo] = useState<number | null>(previo?.animo ?? null);
  const [emociones, setEmociones] = useState<string[]>(previo?.emociones ?? []);
  const [filaId, setFilaId] = useState<string | null>(null);
  const [nombrar, setNombrar] = useState(false);
  const [error, setError] = useState(false);

  async function elegir(a: number) {
    setAnimo(a); setError(false);
    const { data: { user } } = await sb.auth.getUser(); if (!user) return;
    const r = filaId ? await sb.from("checkins").update({ animo: a }).eq("id", filaId).select("id").single()
      : await sb.from("checkins").insert({ user_id: user.id, fecha: hoyISO(), animo: a, emociones }).select("id").single();
    if (r.error) { setError(true); return; }
    setFilaId(r.data.id as string); registrar("checkin");
  }
  async function cambiarEmocion(e: string) {
    const nuevas = emociones.includes(e) ? emociones.filter((x) => x !== e) : [...emociones, e];
    setEmociones(nuevas);
    if (filaId) await sb.from("checkins").update({ emociones: nuevas }).eq("id", filaId);
  }
  const respuesta = animo === null ? null : animo <= 2 ? "Gracias por decírtelo. Hoy toca ir despacio." : animo === 3 ? "Un día regular también cuenta." : "Qué bien. Date un momento para notar qué te ayudó.";

  return (
    <section className="tarjeta" aria-labelledby="t-animo">
      <h3 id="t-animo">¿Cómo llegas a este momento?</h3>
      <div className="orbes">
        {ANIMOS.map((a, i) => (
          <button key={a.n} className="orbe-boton" aria-pressed={animo === a.n} onClick={() => elegir(a.n)}>
            <span className="orbe" style={{ background: ESFERAS[i] }} aria-hidden /><span>{a.texto}</span>
          </button>
        ))}
      </div>
      {error && <p className="error">No se pudo guardar. Inténtalo de nuevo.</p>}
      {animo !== null && (
        <div className="pila aparece" style={{ gap: 12 }}>
          <p className="tenue">{respuesta} <span className="mini">¿Qué te haría bien ahora?</span></p>
          <Necesito key={animo} contenidos={contenidos} nivel={nivel} compacto inicial={SUGERENCIA[animo]} prioridad={PRIORIDAD[animo]} />
          {!nombrar ? <button className="enlace-texto mini" style={{ alignSelf: "flex-start" }} onClick={() => setNombrar(true)}>Ponerle nombre a lo que siento</button> : (
            <div className="opciones aparece">
              {EMOCIONES.map((e) => <button key={e} className="opcion" style={{ padding: "6px 12px", fontSize: ".82rem" }} aria-pressed={emociones.includes(e)} onClick={() => cambiarEmocion(e)}>{e}</button>)}
            </div>
          )}
        </div>
      )}
      <p className="mini">Solo tú ves esta información.</p>
    </section>
  );
}

export type HabitoHoyT = { id: string; clave: string | null; nombre: string; meta: number; unidad: string; valor: number };

export function HabitoHoy({ h }: { h: HabitoHoyT }) {
  const sb = supabaseNavegador();
  const router = useRouter();
  const [valor, setValor] = useState(h.valor);
  async function poner(v: number) {
    const anterior = valor; setValor(v);
    const { data: { user } } = await sb.auth.getUser(); if (!user) return;
    const { error } = await sb.from("habito_registros").upsert({ habito_id: h.id, user_id: user.id, fecha: hoyISO(), valor: v });
    if (error) { setValor(anterior); return; }
    registrar(h.clave === "agua" ? "agua_registrada" : "habito_registrado", { clave: h.clave ?? "propio" });
    router.refresh();
  }
  if (h.meta > 1) return (
    <div className="item">
      <span className="icono-redondo"><Icono n={h.clave === "agua" ? "agua" : "circulo"} /></span>
      <div className="crece"><p>{h.nombre}</p><p className="mini">{valor} de {h.meta} {h.unidad}</p>
        <div className="barra-progreso" style={{ marginTop: 4 }}><span style={{ width: `${Math.min(100, (valor / h.meta) * 100)}%` }} /></div></div>
      <button className="boton sutil s" aria-label={`Quitar un ${h.unidad || "registro"}`} disabled={valor === 0} onClick={() => poner(Math.max(0, valor - 1))}>−</button>
      <button className="boton s" aria-label={`Sumar un ${h.unidad || "registro"}`} onClick={() => poner(Math.min(50, valor + 1))}>+</button>
    </div>
  );
  return (
    <div className="item">
      <button className="check" aria-pressed={valor > 0} aria-label={`${valor > 0 ? "Desmarcar" : "Marcar"} ${h.nombre}`} onClick={() => poner(valor > 0 ? 0 : 1)}>{valor > 0 && <Icono n="check" t={16} />}</button>
      <span className="crece" style={{ textDecoration: valor > 0 ? "line-through" : undefined, color: valor > 0 ? "var(--texto-2)" : undefined }}>{h.nombre}</span>
    </div>
  );
}
