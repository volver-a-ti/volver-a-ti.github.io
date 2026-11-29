"use client";
import { useEffect, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import type { Señal } from "@/lib/crisis";

type Linea = { pais: string; nombre: string; telefono: string };

/** Tarjeta de apoyo que aparece si lo que escribe sugiere riesgo. Calmada, sin alarmas, con recursos. */
export function ApoyoCrisis({ señal, onCerrar }: { señal: Señal; onCerrar?: () => void }) {
  const [aj, setAj] = useState<{ crisis_texto: string; crisis_lineas: Linea[] } | null>(null);
  useEffect(() => { if (señal) supabaseNavegador().from("ajustes_app").select("crisis_texto,crisis_lineas").eq("id", 1).maybeSingle().then((r: { data: { crisis_texto: string; crisis_lineas: Linea[] } | null }) => setAj(r.data)); }, [señal]);
  if (!señal) return null;
  return (
    <section className="tarjeta alerta aparece" role="alert" aria-live="assertive">
      <p className="antetitulo" style={{ color: "var(--peligro)" }}>Estamos contigo</p>
      <h3>{señal === "violencia" ? "Tu seguridad es lo primero" : "Lo que sientes importa, y no tienes que sostenerlo en soledad"}</h3>
      <p>{aj?.crisis_texto ?? "Si sientes que tu vida o la de otra persona corre peligro, llama ahora al número de emergencias de tu país."}</p>
      {señal === "violencia" && <p className="tenue">Si convives con la persona que te hace daño, borra el historial si lo necesitas y busca un lugar seguro. Puedes pedir ayuda a servicios especializados en violencia de tu país.</p>}
      {aj?.crisis_lineas?.length ? (
        <ul className="pila" style={{ paddingLeft: 18, margin: 0 }}>
          {aj.crisis_lineas.map((l) => <li key={l.pais + l.telefono}><strong>{l.pais}</strong> · {l.nombre}: <a href={`tel:${l.telefono.replace(/[^\d+]/g, "")}`}>{l.telefono}</a></li>)}
        </ul>
      ) : null}
      <p className="mini">Volver a Ti no es un servicio de emergencias ni sustituye la atención profesional. Lo que escribiste sigue siendo privado: nadie más lo ha leído.</p>
      {onCerrar && <button className="boton sutil s" onClick={onCerrar}>Entendido</button>}
    </section>
  );
}
