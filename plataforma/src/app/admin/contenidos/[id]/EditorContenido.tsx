"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";
import { SubirArchivo } from "../../SubirArchivo";

type C = Record<string, unknown>;
type Cuerpo = Record<string, unknown>;
const TIPOS = ["meditacion", "audio", "sonido", "respiracion", "receta", "rutina", "articulo", "video", "podcast", "reflexion"];
const SECCIONES = ["descansa", "respira", "nutre", "muevete", "interior", "biblioteca"];
const lineas = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);

function aFormulario(cu: Cuerpo) {
  const ing = (cu.ingredientes as { cantidad: string; nombre: string }[] | undefined) ?? [];
  const pasos = (cu.pasos as (string | { nombre: string; segundos: number; detalle?: string })[] | undefined) ?? [];
  const pat = (cu.patron as Record<string, number> | undefined) ?? { inhala: 4, sostiene: 0, exhala: 6, pausa: 0 };
  return {
    texto: (cu.texto as string) ?? "", audio_pendiente: !!cu.audio_pendiente, porciones: String(cu.porciones ?? ""),
    ingredientes: ing.map((i) => `${i.cantidad} | ${i.nombre}`).join("\n"),
    pasos: pasos.map((p) => (typeof p === "string" ? p : `${p.nombre} | ${p.segundos} | ${p.detalle ?? ""}`)).join("\n"),
    alergenos: ((cu.alergenos as string[]) ?? []).join(", "),
    nutricion: Object.entries((cu.nutricion as Record<string, string>) ?? {}).map(([k, v]) => `${k}: ${v}`).join("\n"), nutricion_verificada: !!cu.nutricion,
    nivel: (cu.nivel as string) ?? "principiante", equipamiento: ((cu.equipamiento as string[]) ?? []).join(", "), advertencias: (cu.advertencias as string) ?? "",
    inhala: pat.inhala ?? 4, sostiene: pat.sostiene ?? 0, exhala: pat.exhala ?? 6, pausa: pat.pausa ?? 0, ciclos: (cu.ciclos as number) ?? 8,
  };
}
type F = ReturnType<typeof aFormulario>;
function aCuerpo(tipo: string, f: F): Cuerpo {
  const base: Cuerpo = { texto: f.texto || undefined, audio_pendiente: f.audio_pendiente || undefined };
  if (tipo === "receta") return {
    porciones: Number(f.porciones) || undefined, pasos: lineas(f.pasos), alergenos: f.alergenos.split(",").map((x) => x.trim()).filter(Boolean),
    ingredientes: lineas(f.ingredientes).map((l) => { const [a, b] = l.split("|").map((x) => x.trim()); return b ? { cantidad: a, nombre: b } : { cantidad: "", nombre: a }; }),
    nutricion: f.nutricion_verificada && f.nutricion.trim() ? Object.fromEntries(lineas(f.nutricion).map((l) => { const [k, ...v] = l.split(":"); return [k.trim(), v.join(":").trim()]; })) : null,
  };
  if (tipo === "rutina") return { ...base, nivel: f.nivel, equipamiento: f.equipamiento.split(",").map((x) => x.trim()).filter(Boolean), advertencias: f.advertencias,
    pasos: lineas(f.pasos).map((l) => { const [n, s, d] = l.split("|").map((x) => x.trim()); return { nombre: n, segundos: Number(s) || 30, detalle: d || "" }; }) };
  if (tipo === "respiracion") return { ...base, patron: { inhala: f.inhala, sostiene: f.sostiene, exhala: f.exhala, pausa: f.pausa }, ciclos: f.ciclos };
  return base;
}

export function EditorContenido({ c, d }: { c?: C; d?: { media: string | null; cuerpo: Cuerpo } }) {
  const sb = supabaseNavegador();
  const router = useRouter();
  const [k, setK] = useState<C>(c ?? { tipo: "meditacion", seccion: "respira", categoria: "", titulo: "", resumen: "", duracion_min: 5, etiquetas: [], acceso: "gratis", provisional: true, publicado: false, orden: 0, publicar_en: new Date().toISOString() });
  const [media, setMedia] = useState(d?.media ?? "");
  const [f, setF] = useState<F>(aFormulario(d?.cuerpo ?? {}));
  const [estado, setEstado] = useState("");
  const pon = (x: string, v: unknown) => setK({ ...k, [x]: v });
  const pf = <K extends keyof F>(x: K, v: F[K]) => setF({ ...f, [x]: v });
  const tipo = k.tipo as string;

  async function guardar() {
    setEstado("Guardando…");
    const { id, creado, actualizado, ...resto } = k; void creado; void actualizado;
    const fila = { ...resto, actualizado: new Date().toISOString() };
    const r = id ? await sb.from("contenidos").update(fila).eq("id", id as string).select("id").single() : await sb.from("contenidos").insert(fila).select("id").single();
    if (r.error) { setEstado(`Error: ${r.error.message}`); return; }
    const det = await sb.from("contenido_detalle").upsert({ contenido_id: r.data.id, media: media || null, cuerpo: aCuerpo(tipo, f) });
    if (det.error) { setEstado(`Error: ${det.error.message}`); return; }
    setEstado("Guardado ✓");
    if (!id) router.replace(`/admin/contenidos/${r.data.id}`); else router.refresh();
  }

  return (
    <section className="tarjeta pila">
      <h1>{(k.titulo as string) || "Nuevo contenido"}</h1>
      <div className="fila">
        <label className="fila" style={{ flexDirection: "row", gap: 6 }}><input type="checkbox" checked={!!k.publicado} onChange={(e) => pon("publicado", e.target.checked)} />Publicado</label>
        <label className="fila" style={{ flexDirection: "row", gap: 6 }}><input type="checkbox" checked={!!k.provisional} onChange={(e) => pon("provisional", e.target.checked)} />Provisional (marcar mientras no sea material oficial)</label>
      </div>
      <div className="fila">
        <label className="crece">Tipo<select value={tipo} onChange={(e) => pon("tipo", e.target.value)}>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="crece">Sección<select value={k.seccion as string} onChange={(e) => pon("seccion", e.target.value)}>{SECCIONES.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="crece">Categoría<input type="text" value={k.categoria as string} onChange={(e) => pon("categoria", e.target.value)} /></label>
      </div>
      <label>Título<input type="text" value={k.titulo as string} onChange={(e) => pon("titulo", e.target.value)} /></label>
      <label>Resumen<textarea style={{ minHeight: 70 }} value={k.resumen as string} onChange={(e) => pon("resumen", e.target.value)} /></label>
      <div className="fila">
        <label className="crece">Duración (min)<input type="number" min={0} value={(k.duracion_min as number) ?? ""} onChange={(e) => pon("duracion_min", e.target.value ? Number(e.target.value) : null)} /></label>
        <label className="crece">Acceso<select value={k.acceso as string} onChange={(e) => pon("acceso", e.target.value)}><option value="gratis">Gratis</option><option value="plus">Plus</option><option value="premium">Plus (antes Premium)</option></select></label>
        <label className="crece">Publicar a partir de<input type="datetime-local" value={String(k.publicar_en ?? "").slice(0, 16)} onChange={(e) => pon("publicar_en", new Date(e.target.value).toISOString())} /></label>
        <label style={{ width: 90 }}>Orden<input type="number" value={k.orden as number} onChange={(e) => pon("orden", Number(e.target.value))} /></label>
      </div>
      <label>Etiquetas (separadas por comas: manana, noche, necesito:descansar, nivel:principiante, ingredientes…)
        <input type="text" value={(k.etiquetas as string[]).join(", ")} onChange={(e) => pon("etiquetas", e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} /></label>
      <div className="fila">
        <label className="crece">Audio o vídeo (ruta privada o URL https)<input type="text" value={media} onChange={(e) => setMedia(e.target.value)} /></label>
        {k.id ? <SubirArchivo bucket="contenido" carpeta={k.id as string} texto="Subir archivo" aceptar="audio/*,video/*" alSubir={setMedia} /> : <span className="mini">Guarda primero para subir archivos</span>}
        <SubirArchivo bucket="portadas" carpeta="contenidos" texto="Subir portada" publico aceptar="image/*" alSubir={(u) => pon("portada", u)} />
      </div>
      <p className="mini">La música y los sonidos deben tener licencia de uso comercial antes de publicarse.</p>

      {tipo === "receta" ? (<>
        <label>Porciones<input type="number" value={f.porciones} onChange={(e) => pf("porciones", e.target.value)} /></label>
        <label>Ingredientes (una línea: cantidad | ingrediente)<textarea value={f.ingredientes} onChange={(e) => pf("ingredientes", e.target.value)} /></label>
        <label>Preparación (un paso por línea)<textarea value={f.pasos} onChange={(e) => pf("pasos", e.target.value)} /></label>
        <label>Alérgenos (separados por comas)<input type="text" value={f.alergenos} onChange={(e) => pf("alergenos", e.target.value)} /></label>
        <label>Información nutricional (una línea: dato: valor)<textarea style={{ minHeight: 70 }} value={f.nutricion} onChange={(e) => pf("nutricion", e.target.value)} /></label>
        <label className="fila" style={{ flexDirection: "row", gap: 6 }}><input type="checkbox" checked={f.nutricion_verificada} onChange={(e) => pf("nutricion_verificada", e.target.checked)} />La información nutricional está verificada (si no, no se muestra)</label>
        <p className="aviso">Evita mensajes de culpa, restricción extrema, conteo obsesivo de calorías o comparaciones corporales.</p>
      </>) : tipo === "rutina" ? (<>
        <div className="fila"><label className="crece">Nivel<select value={f.nivel} onChange={(e) => pf("nivel", e.target.value)}><option>principiante</option><option>intermedio</option><option>avanzado</option></select></label>
          <label className="crece">Equipamiento (comas)<input type="text" value={f.equipamiento} onChange={(e) => pf("equipamiento", e.target.value)} /></label></div>
        <label>Pasos (una línea: ejercicio | segundos | indicación)<textarea style={{ minHeight: 160 }} value={f.pasos} onChange={(e) => pf("pasos", e.target.value)} /></label>
        <label>Advertencias de seguridad y adaptaciones<textarea style={{ minHeight: 70 }} value={f.advertencias} onChange={(e) => pf("advertencias", e.target.value)} /></label>
      </>) : tipo === "respiracion" ? (
        <div className="fila">{(["inhala", "sostiene", "exhala", "pausa", "ciclos"] as const).map((x) => <label key={x} className="crece">{x}<input type="number" min={0} max={x === "ciclos" ? 60 : 20} value={f[x]} onChange={(e) => pf(x, Number(e.target.value))} /></label>)}</div>
      ) : null}
      {tipo !== "receta" && <>
        <label>Texto o guion<textarea style={{ minHeight: 160 }} value={f.texto} onChange={(e) => pf("texto", e.target.value)} /></label>
        <label className="fila" style={{ flexDirection: "row", gap: 6 }}><input type="checkbox" checked={f.audio_pendiente} onChange={(e) => pf("audio_pendiente", e.target.checked)} />Audio pendiente de grabación (avisa a la usuaria)</label>
      </>}
      <div className="fila entre">
        {k.id ? <button className="enlace-texto" style={{ color: "var(--peligro)" }} onClick={async () => { if (confirm("¿Eliminar este contenido?")) { await sb.from("contenidos").delete().eq("id", k.id as string); router.push("/admin/contenidos"); } }}>Eliminar</button> : <span />}
        <span className="fila"><span className="mini">{estado}</span><button className="boton" disabled={!(k.titulo as string)?.trim()} onClick={guardar}>Guardar</button></span>
      </div>
    </section>
  );
}
