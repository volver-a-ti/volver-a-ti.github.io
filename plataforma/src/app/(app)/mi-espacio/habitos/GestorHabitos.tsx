"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";
import { HABITOS } from "@/lib/catalogo";

type H = { id: string; clave: string | null; nombre: string; meta: number; unidad: string; momento: string | null; activo: boolean; orden: number };
const MOMENTOS = [["manana", "Mañana"], ["tarde", "Tarde"], ["noche", "Noche"]];

export function GestorHabitos({ habitos }: { habitos: H[] }) {
  const sb = supabaseNavegador();
  const router = useRouter();
  const [nuevo, setNuevo] = useState({ nombre: "", momento: "tarde", meta: 1 });
  const [error, setError] = useState("");
  const tiene = new Set(habitos.map((h) => h.clave));

  async function hacer(p: PromiseLike<{ error: unknown }>) { setError(""); const { error } = await p; if (error) setError("No se pudo guardar."); router.refresh(); }
  async function uid() { return (await sb.auth.getUser()).data.user!.id; }

  return (
    <div className="pila">
      <section className="tarjeta">
        <h3>Activos</h3>
        {habitos.length === 0 && <p className="tenue">Aún no tienes hábitos.</p>}
        {habitos.map((h) => (
          <div key={h.id} className="item" style={{ opacity: h.activo ? 1 : .55 }}>
            <span className="crece"><strong>{h.nombre}</strong><br /><span className="mini">{MOMENTOS.find((m) => m[0] === h.momento)?.[1] ?? "Cualquier momento"}{h.meta > 1 ? ` · ${h.meta} ${h.unidad || "veces"}` : ""}</span></span>
            <button className="boton sutil s" onClick={() => hacer(sb.from("habitos").update({ activo: !h.activo }).eq("id", h.id))}>{h.activo ? "Pausar" : "Activar"}</button>
            <button className="enlace-texto mini" aria-label={`Eliminar ${h.nombre}`} onClick={() => confirm(`¿Eliminar «${h.nombre}» y su historial?`) && hacer(sb.from("habitos").delete().eq("id", h.id))}>Eliminar</button>
          </div>
        ))}
      </section>
      <section className="tarjeta">
        <h3>Añadir del catálogo</h3>
        <div className="opciones">
          {HABITOS.filter((h) => !tiene.has(h.clave)).map((h) => (
            <button key={h.clave} className="opcion" onClick={async () => hacer(sb.from("habitos").insert({ user_id: await uid(), clave: h.clave, nombre: h.nombre, icono: h.icono, meta: h.meta, unidad: h.unidad, momento: h.momento, orden: habitos.length }))}>+ {h.nombre}</button>
          ))}
        </div>
      </section>
      <section className="tarjeta pila">
        <h3>Crear uno propio</h3>
        <label>Nombre<input type="text" maxLength={60} value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Ej.: Llamar a mi madre" /></label>
        <div className="fila">
          <label className="crece">Momento<select value={nuevo.momento} onChange={(e) => setNuevo({ ...nuevo, momento: e.target.value })}>{MOMENTOS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
          <label className="crece">Veces al día<input type="number" min={1} max={20} value={nuevo.meta} onChange={(e) => setNuevo({ ...nuevo, meta: Number(e.target.value) || 1 })} /></label>
        </div>
        <button className="boton" disabled={!nuevo.nombre.trim()} onClick={async () => { await hacer(sb.from("habitos").insert({ user_id: await uid(), nombre: nuevo.nombre.trim(), momento: nuevo.momento, meta: nuevo.meta, orden: habitos.length })); setNuevo({ nombre: "", momento: "tarde", meta: 1 }); }}>Añadir</button>
      </section>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
