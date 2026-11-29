"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";
import { TIPOS_BLOQUE, type Bloque } from "@/lib/bloques";
import { HABITOS } from "@/lib/catalogo";
import { SubirArchivo } from "../../../../SubirArchivo";

const lineas = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);

/** Editor visual de un día: bloques reutilizables que se añaden, ordenan y editan sin programar. */
export function EditorBloques({ retoId, dia, inicial, contenidos, vista }: { retoId: string; dia: number; inicial: { titulo: string; bloques: Bloque[] }; contenidos: { id: string; titulo: string; tipo: string }[]; vista: string }) {
  const sb = supabaseNavegador();
  const router = useRouter();
  const [titulo, setTitulo] = useState(inicial.titulo);
  const [bloques, setBloques] = useState<Bloque[]>(inicial.bloques);
  const [estado, setEstado] = useState("");
  const cambiar = (i: number, b: Partial<Bloque>) => { setBloques(bloques.map((x, j) => (j === i ? ({ ...x, ...b } as Bloque) : x))); setEstado("Cambios sin guardar"); };
  const mover = (i: number, d: number) => { const n = [...bloques]; const [b] = n.splice(i, 1); n.splice(i + d, 0, b); setBloques(n); setEstado("Cambios sin guardar"); };

  async function guardar() {
    setEstado("Guardando…");
    const limpios = bloques.map((b) => (b.tipo === "checklist" ? { ...b, items: lineas(b.items.join("\n")) } : b.tipo === "pregunta" ? { ...b, opciones: lineas(b.opciones.join("\n")) } : b));
    setBloques(limpios);
    const { error } = await sb.from("reto_dias").upsert({ reto_id: retoId, dia, titulo, bloques: limpios }, { onConflict: "reto_id,dia" });
    setEstado(error ? `Error: ${error.message}` : "Guardado ✓"); router.refresh();
  }

  return (
    <div className="pila">
      <div className="fila entre"><h1>Día {dia}</h1><a className="mini" href={vista} target="_blank">Ver como usuaria ↗</a></div>
      <label>Título del día<input type="text" value={titulo} onChange={(e) => { setTitulo(e.target.value); setEstado("Cambios sin guardar"); }} /></label>
      {bloques.map((b, i) => (
        <div key={i} className="bloque-editor">
          <div className="fila entre">
            <strong className="mini">{TIPOS_BLOQUE.find((t) => t.tipo === b.tipo)?.nombre}</strong>
            <span className="fila" style={{ gap: 4 }}>
              <button className="boton sutil s" disabled={i === 0} onClick={() => mover(i, -1)} aria-label="Subir">↑</button>
              <button className="boton sutil s" disabled={i === bloques.length - 1} onClick={() => mover(i, 1)} aria-label="Bajar">↓</button>
              <button className="boton sutil s" onClick={() => { setBloques(bloques.filter((_, j) => j !== i)); setEstado("Cambios sin guardar"); }}>Quitar</button>
            </span>
          </div>
          {"titulo" in b && b.tipo !== "descargable" && <input type="text" placeholder="Título (opcional)" value={b.titulo ?? ""} onChange={(e) => cambiar(i, { titulo: e.target.value })} />}
          {b.tipo === "texto" && <textarea value={b.texto} onChange={(e) => cambiar(i, { texto: e.target.value })} />}
          {b.tipo === "video" && <input type="url" placeholder="https://… (mp4 o enlace de vídeo)" value={b.url} onChange={(e) => cambiar(i, { url: e.target.value })} />}
          {b.tipo === "audio" && <div className="fila"><input className="crece" type="text" placeholder="Ruta o URL https" value={b.ruta} onChange={(e) => cambiar(i, { ruta: e.target.value })} /><SubirArchivo bucket="contenido" carpeta={`retos/${retoId}`} texto="Subir audio" aceptar="audio/*" alSubir={(r) => cambiar(i, { ruta: r })} /></div>}
          {b.tipo === "descargable" && <><input type="text" placeholder="Nombre del material" value={b.titulo} onChange={(e) => cambiar(i, { titulo: e.target.value })} />
            <div className="fila"><input className="crece" type="text" placeholder="Ruta o URL https" value={b.url} onChange={(e) => cambiar(i, { url: e.target.value })} /><SubirArchivo bucket="contenido" carpeta={`retos/${retoId}`} texto="Subir PDF" aceptar="application/pdf" alSubir={(r) => cambiar(i, { url: r })} /></div></>}
          {b.tipo === "contenido" && <select value={b.contenido_id} onChange={(e) => cambiar(i, { contenido_id: e.target.value })}><option value="">Elige un contenido…</option>{contenidos.map((c) => <option key={c.id} value={c.id}>{c.titulo} ({c.tipo})</option>)}</select>}
          {(b.tipo === "reflexion" || b.tipo === "pregunta") && <input type="text" placeholder="Pregunta" value={b.pregunta} onChange={(e) => cambiar(i, { pregunta: e.target.value })} />}
          {b.tipo === "pregunta" && <textarea placeholder="Una opción por línea" style={{ minHeight: 80 }} value={b.opciones.join("\n")} onChange={(e) => cambiar(i, { opciones: e.target.value.split("\n") })} />}
          {b.tipo === "checklist" && <textarea placeholder="Un elemento por línea" style={{ minHeight: 80 }} value={b.items.join("\n")} onChange={(e) => cambiar(i, { items: e.target.value.split("\n") })} />}
          {b.tipo === "habito" && <><select value={b.clave} onChange={(e) => cambiar(i, { clave: e.target.value })}>{HABITOS.map((h) => <option key={h.clave} value={h.clave}>{h.nombre}</option>)}</select>
            <input type="text" placeholder="Texto de la invitación (opcional)" value={b.texto ?? ""} onChange={(e) => cambiar(i, { texto: e.target.value })} /></>}
        </div>
      ))}
      <div className="tarjeta suave">
        <p className="mini" style={{ fontWeight: 600 }}>Añadir bloque</p>
        <div className="opciones">{TIPOS_BLOQUE.map((t) => <button key={t.tipo} className="opcion" onClick={() => { setBloques([...bloques, t.nuevo()]); setEstado("Cambios sin guardar"); }}>+ {t.nombre}</button>)}</div>
      </div>
      <div className="fila entre" style={{ position: "sticky", bottom: 0, background: "var(--fondo)", padding: "10px 0" }}>
        <span className="mini">{estado}</span><button className="boton" onClick={guardar}>Guardar día</button>
      </div>
    </div>
  );
}
