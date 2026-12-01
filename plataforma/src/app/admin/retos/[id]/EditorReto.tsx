"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";
import { SubirArchivo } from "../../SubirArchivo";

type Semana = { n: number; titulo: string; descripcion: string };
type R = Record<string, unknown> & { id: string; semanas: Semana[] };
type Ed = { id: string; nombre: string; inicio: string; cupo: number | null; abierta: boolean };

export function EditorReto({ reto, ediciones }: { reto: R; ediciones: Ed[] }) {
  const sb = supabaseNavegador();
  const router = useRouter();
  const [r, setR] = useState<R>(reto);
  const [estado, setEstado] = useState("");
  const [ed, setEd] = useState({ nombre: "", inicio: "", cupo: "" });
  const pon = (k: string, v: unknown) => { setR({ ...r, [k]: v }); setEstado(""); };
  const txt = (k: string, etiqueta: string, area = false) => (
    <label>{etiqueta}{area ? <textarea value={(r[k] as string) ?? ""} onChange={(e) => pon(k, e.target.value)} style={{ minHeight: 80 }} />
      : <input type="text" value={(r[k] as string) ?? ""} onChange={(e) => pon(k, e.target.value || null)} />}</label>
  );

  async function guardar() {
    setEstado("Guardando…");
    const { id, creado, actualizado, ...resto } = r; void creado; void actualizado;
    const { error } = await sb.from("retos").update({ ...resto, actualizado: new Date().toISOString() }).eq("id", id);
    setEstado(error ? `Error: ${error.message}` : "Guardado ✓"); router.refresh();
  }
  async function borrar() {
    if (!confirm("¿Eliminar este reto, todos sus días y las inscripciones de las usuarias? No se puede deshacer.")) return;
    if (prompt("Escribe el nombre del reto para confirmar") !== r.titulo) return;
    await sb.from("retos").delete().eq("id", r.id); router.push("/admin/retos");
  }

  return (
    <section className="tarjeta pila">
      <div className="fila entre"><h1>{r.titulo as string}</h1><span className="mini">/r/{r.slug as string}</span></div>
      <div className="fila">
        <label className="fila" style={{ flexDirection: "row", gap: 6 }}><input type="checkbox" checked={!!r.publicado} onChange={(e) => pon("publicado", e.target.checked)} />Publicado</label>
        <label className="fila" style={{ flexDirection: "row", gap: 6 }}><input type="checkbox" checked={!!r.provisional} onChange={(e) => pon("provisional", e.target.checked)} />Contenido provisional</label>
        <label className="fila" style={{ flexDirection: "row", gap: 6 }}><input type="checkbox" checked={!!r.destacado} onChange={(e) => pon("destacado", e.target.checked)} />Destacado</label>
        <label className="fila" style={{ flexDirection: "row", gap: 6 }}><input type="checkbox" checked={!!r.certificado} onChange={(e) => pon("certificado", e.target.checked)} />Certificado</label>
        <label className="fila" style={{ flexDirection: "row", gap: 6 }}><input type="checkbox" checked={!!r.comunidad} onChange={(e) => pon("comunidad", e.target.checked)} />Comunidad</label>
      </div>
      {txt("titulo", "Nombre")}{txt("subtitulo", "Subtítulo (p. ej. 28 días)")}{txt("descripcion", "Descripción", true)}
      <div className="fila">
        <label className="crece">Duración (días)<input type="number" min={1} max={365} value={r.duracion_dias as number} onChange={(e) => pon("duracion_dias", Number(e.target.value))} /></label>
        <label className="crece">Modalidad<select value={r.modalidad as string} onChange={(e) => pon("modalidad", e.target.value)}><option value="individual">Individual</option><option value="grupal">Grupal</option><option value="ambas">Ambas</option></select></label>
        <label className="crece">Orden<input type="number" value={r.orden as number} onChange={(e) => pon("orden", Number(e.target.value))} /></label>
      </div>
      <div className="fila">
        <label className="crece">Nivel de acceso<select value={r.acceso as string} onChange={(e) => pon("acceso", e.target.value)}>
          <option value="gratis">Gratis</option><option value="plus">Plus</option><option value="premium">Plus (antes Premium)</option><option value="pago">Pago individual</option><option value="programa">Exclusivo de un programa</option></select></label>
        {r.acceso === "pago" && <>
          <label className="crece">Precio (USD)<input type="number" min={0} step="0.01" value={((r.precio_cents as number) ?? 0) / 100} onChange={(e) => pon("precio_cents", Math.round(Number(e.target.value) * 100))} /></label>
          <label className="crece">Incluido también en<select value={(r.incluido_en as string) ?? ""} onChange={(e) => pon("incluido_en", e.target.value || null)}><option value="">Ningún plan</option><option value="plus">Plus</option><option value="premium">Plus (antes Premium)</option></select></label>
          <label className="crece">Precio de Stripe (opcional)<input type="text" placeholder="price_..." value={(r.stripe_price as string) ?? ""} onChange={(e) => pon("stripe_price", e.target.value || null)} /></label>
        </>}
        {r.acceso === "programa" && <label className="crece">Código del programa<input type="text" value={(r.programa as string) ?? ""} onChange={(e) => pon("programa", e.target.value || null)} /></label>}
      </div>
      <div className="fila">
        <label className="crece">Disponible desde (opcional)<input type="date" value={(r.inicio as string) ?? ""} onChange={(e) => pon("inicio", e.target.value || null)} /></label>
        <label className="crece">Hasta (opcional)<input type="date" value={(r.fin as string) ?? ""} onChange={(e) => pon("fin", e.target.value || null)} /></label>
      </div>
      <div className="fila">
        <label className="crece">Vídeo de introducción (URL https o archivo)<input type="text" value={(r.video_intro as string) ?? ""} onChange={(e) => pon("video_intro", e.target.value || null)} /></label>
        <SubirArchivo bucket="portadas" carpeta={`retos/${r.id}`} texto="Subir portada" alSubir={(u) => pon("portada", u)} publico />
      </div>
      <div className="pila">
        <p className="mini" style={{ fontWeight: 600 }}>Semanas (opcional, 7 días cada una)</p>
        {r.semanas.map((s, i) => (
          <div key={i} className="fila">
            <input type="text" style={{ maxWidth: 220 }} value={s.titulo} placeholder={`Semana ${s.n}`} onChange={(e) => pon("semanas", r.semanas.map((x, j) => (j === i ? { ...x, titulo: e.target.value } : x)))} />
            <input type="text" className="crece" value={s.descripcion} placeholder="Descripción" onChange={(e) => pon("semanas", r.semanas.map((x, j) => (j === i ? { ...x, descripcion: e.target.value } : x)))} />
            <button className="enlace-texto mini" onClick={() => pon("semanas", r.semanas.filter((_, j) => j !== i).map((x, j) => ({ ...x, n: j + 1 })))}>Quitar</button>
          </div>
        ))}
        <button className="boton sutil s" style={{ alignSelf: "flex-start" }} onClick={() => pon("semanas", [...r.semanas, { n: r.semanas.length + 1, titulo: "", descripcion: "" }])}>+ Semana</button>
      </div>
      <div className="fila entre">
        <button className="enlace-texto" style={{ color: "var(--peligro)" }} onClick={borrar}>Eliminar reto</button>
        <span className="fila"><span className="mini">{estado}</span><button className="boton" onClick={guardar}>Guardar</button></span>
      </div>

      <hr className="divisor" />
      <h3>Ediciones grupales</h3>
      {ediciones.map((e) => (
        <div key={e.id} className="item"><span className="crece">{e.nombre} · empieza {e.inicio}{e.cupo ? ` · cupo ${e.cupo}` : ""}</span>
          <button className="boton sutil s" onClick={async () => { await sb.from("ediciones").update({ abierta: !e.abierta }).eq("id", e.id); router.refresh(); }}>{e.abierta ? "Cerrar inscripción" : "Abrir"}</button></div>
      ))}
      <div className="fila">
        <input type="text" className="crece" placeholder="Nombre (p. ej. Edición de enero)" value={ed.nombre} onChange={(e) => setEd({ ...ed, nombre: e.target.value })} />
        <input type="date" style={{ maxWidth: 170 }} value={ed.inicio} onChange={(e) => setEd({ ...ed, inicio: e.target.value })} />
        <input type="number" style={{ maxWidth: 100 }} placeholder="Cupo" value={ed.cupo} onChange={(e) => setEd({ ...ed, cupo: e.target.value })} />
        <button className="boton s" disabled={!ed.nombre || !ed.inicio} onClick={async () => { await sb.from("ediciones").insert({ reto_id: r.id, nombre: ed.nombre, inicio: ed.inicio, cupo: ed.cupo ? Number(ed.cupo) : null }); setEd({ nombre: "", inicio: "", cupo: "" }); router.refresh(); }}>Crear edición</button>
      </div>
    </section>
  );
}
