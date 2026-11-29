"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";
import { registrar } from "@/lib/eventos";

type Noche = { fecha: string; acostarse: string | null; levantarse: string | null; despertares: number | null; calidad: number | null; nota: string };
export function RegistroSueno({ hoy, previo }: { hoy: string; previo: Noche | null }) {
  const router = useRouter();
  const [n, setN] = useState<Noche>(previo ?? { fecha: hoy, acostarse: "23:00", levantarse: "07:00", despertares: 0, calidad: null, nota: "" });
  const [estado, setEstado] = useState("");
  async function guardar() {
    const sb = supabaseNavegador(); const { data: { user } } = await sb.auth.getUser(); if (!user) return;
    const { error } = await sb.from("sueno").upsert({ ...n, user_id: user.id }, { onConflict: "user_id,fecha" });
    setEstado(error ? "error" : "ok");
    if (!error) { registrar("sueno_registrado"); router.refresh(); }
  }
  return (
    <section className="tarjeta pila">
      <div className="fila">
        <label className="crece">Me acosté<input type="time" value={n.acostarse?.slice(0, 5) ?? ""} onChange={(e) => setN({ ...n, acostarse: e.target.value })} /></label>
        <label className="crece">Me levanté<input type="time" value={n.levantarse?.slice(0, 5) ?? ""} onChange={(e) => setN({ ...n, levantarse: e.target.value })} /></label>
      </div>
      <label>¿Cuántas veces te despertaste?<input type="number" min={0} max={30} value={n.despertares ?? 0} onChange={(e) => setN({ ...n, despertares: Number(e.target.value) })} /></label>
      <div className="pila"><span className="mini" style={{ fontWeight: 600 }}>¿Cómo descansaste?</span>
        <div className="opciones">{["Muy mal", "Mal", "Regular", "Bien", "Muy bien"].map((t, i) => <button key={t} className="opcion" aria-pressed={n.calidad === i + 1} onClick={() => setN({ ...n, calidad: i + 1 })}>{t}</button>)}</div>
      </div>
      <label>Nota (opcional)<input type="text" value={n.nota} maxLength={300} onChange={(e) => setN({ ...n, nota: e.target.value })} /></label>
      <button className="boton" disabled={!n.calidad} onClick={guardar}>{previo ? "Actualizar" : "Guardar"}</button>
      {estado === "ok" && <p className="mini" role="status">Guardado.</p>}
      {estado === "error" && <p className="error" role="alert">No se pudo guardar.</p>}
    </section>
  );
}
