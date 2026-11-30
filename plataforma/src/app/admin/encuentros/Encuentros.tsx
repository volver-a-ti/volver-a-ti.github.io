"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";

type E = { id: string; titulo: string; descripcion: string; fecha: string; duracion_min: number; enlace: string };
const vacio = { titulo: "Encuentro en vivo con el Dr. Adam", descripcion: "", fecha: "", duracion_min: 60, enlace: "" };
const fmt = (s: string) => new Date(s).toLocaleString("es", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export function Encuentros({ lista }: { lista: E[] }) {
  const sb = supabaseNavegador(); const router = useRouter();
  const [n, setN] = useState(vacio); const [error, setError] = useState("");
  const valido = n.titulo.trim() && n.fecha && (!n.enlace || n.enlace.startsWith("https://"));
  return (
    <>
      <section className="tarjeta pila">
        <h3>Nuevo encuentro</h3>
        <label>Título<input type="text" value={n.titulo} maxLength={120} onChange={(e) => setN({ ...n, titulo: e.target.value })} /></label>
        <label>De qué hablaremos (opcional)<textarea rows={2} maxLength={600} value={n.descripcion} onChange={(e) => setN({ ...n, descripcion: e.target.value })} /></label>
        <div className="fila" style={{ flexWrap: "wrap" }}>
          <label className="crece">Fecha y hora (tu hora local)<input type="datetime-local" value={n.fecha} onChange={(e) => setN({ ...n, fecha: e.target.value })} /></label>
          <label style={{ width: 140 }}>Duración (min)<input type="number" min={10} max={240} value={n.duracion_min} onChange={(e) => setN({ ...n, duracion_min: Number(e.target.value) })} /></label>
        </div>
        <label>Enlace de Zoom, Meet o YouTube (empieza por https://)<input type="url" value={n.enlace} placeholder="Puedes añadirlo más tarde" onChange={(e) => setN({ ...n, enlace: e.target.value.trim() })} /></label>
        <button className="boton" disabled={!valido} onClick={async () => {
          const { data: e, error } = await sb.from("encuentros").insert({ titulo: n.titulo.trim(), descripcion: n.descripcion.trim(), fecha: new Date(n.fecha).toISOString(), duracion_min: n.duracion_min }).select("id").single();
          const e2 = !error && e && n.enlace ? (await sb.from("encuentro_enlaces").insert({ encuentro_id: e.id, enlace: n.enlace })).error : null;
          setError(error ? "No se pudo guardar. Revisa la fecha." : e2 ? "Encuentro guardado, pero el enlace no. Revísalo abajo." : ""); if (!error) { setN(vacio); router.refresh(); }
        }}>Programar encuentro</button>
        {error && <p className="error">{error}</p>}
      </section>
      {lista.map((e) => (
        <section key={e.id} className="tarjeta pila" style={{ gap: 8 }}>
          <div className="fila entre"><strong>{e.titulo}</strong>{new Date(e.fecha) < new Date() && <span className="mini">Ya pasó</span>}</div>
          <p className="tenue">{fmt(e.fecha)} · {e.duracion_min} min</p>
          <label>Enlace<input type="url" defaultValue={e.enlace} placeholder="https://…" onBlur={async (ev) => {
            const v = ev.target.value.trim(); if (v === e.enlace) return;
            if (v && !v.startsWith("https://")) { setError("El enlace debe empezar por https://"); return; }
            const { error } = v ? await sb.from("encuentro_enlaces").upsert({ encuentro_id: e.id, enlace: v }) : await sb.from("encuentro_enlaces").delete().eq("encuentro_id", e.id);
            setError(error ? "No se pudo guardar el enlace." : ""); router.refresh();
          }} /></label>
          <button className="enlace-texto mini" style={{ alignSelf: "flex-start" }} onClick={async () => { if (!confirm("¿Borrar este encuentro?")) return; await sb.from("encuentros").delete().eq("id", e.id); router.refresh(); }}>Borrar</button>
        </section>
      ))}
    </>
  );
}
