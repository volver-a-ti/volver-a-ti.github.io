"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";

type S = { id: string; nombre: string; contacto: string; motivo: string; disponibilidad: string; estado: string; nota_interna: string; creado: string };
const ESTADOS: [string, string][] = [["nueva", "Nueva"], ["contactada", "Contactada"], ["entrevista", "Entrevista"], ["aceptada", "Aceptada"], ["descartada", "Descartada"]];
const fecha = (s: string) => new Date(s).toLocaleDateString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
// Enlace directo a WhatsApp o correo según lo que dejó la persona
const enlace = (c: string) => (c.includes("@") ? `mailto:${c}` : /\d{7,}/.test(c.replace(/\D/g, "")) ? `https://wa.me/${c.replace(/\D/g, "")}` : null);

export function Solicitudes({ lista }: { lista: S[] }) {
  const sb = supabaseNavegador(); const router = useRouter();
  const [filtro, setFiltro] = useState("abiertas"); const [error, setError] = useState("");
  const vis = lista.filter((s) => filtro === "todas" || (filtro === "abiertas" ? !["aceptada", "descartada"].includes(s.estado) : s.estado === filtro));
  const guardar = async (id: string, cambios: Partial<S>) => {
    const { error } = await sb.from("solicitudes_metodo").update(cambios).eq("id", id);
    setError(error ? "No se pudo guardar." : ""); if (!error) router.refresh();
  };
  if (!lista.length) return <section className="tarjeta"><p className="tenue">Aún no hay solicitudes. Cuando alguien rellene el formulario del Método, aparecerá aquí.</p></section>;
  return (
    <>
      <div className="opciones">
        {[["abiertas", "Por atender"], ["todas", "Todas"], ...ESTADOS].map(([v, t]) => <button key={v} className="opcion" aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{t}</button>)}
      </div>
      {error && <p className="error">{error}</p>}
      {vis.map((s) => {
        const url = enlace(s.contacto);
        return (
          <section key={s.id} className="tarjeta pila" style={{ gap: 8 }}>
            <div className="fila entre"><strong>{s.nombre}</strong><span className="mini">{fecha(s.creado)}</span></div>
            <p>{url ? <a href={url} target="_blank" rel="noopener">{s.contacto}</a> : s.contacto}</p>
            {s.motivo && <p className="tenue" style={{ whiteSpace: "pre-wrap" }}>{s.motivo}</p>}
            {s.disponibilidad && <p className="mini">Disponibilidad: {s.disponibilidad}</p>}
            <div className="fila" style={{ flexWrap: "wrap" }}>
              <label style={{ width: 180 }}>Estado<select value={s.estado} onChange={(e) => guardar(s.id, { estado: e.target.value })}>{ESTADOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
              <label className="crece">Nota para ti<input type="text" defaultValue={s.nota_interna} maxLength={1500} onBlur={(e) => e.target.value !== s.nota_interna && guardar(s.id, { nota_interna: e.target.value })} /></label>
            </div>
          </section>
        );
      })}
    </>
  );
}
