import Link from "next/link";
import { Icono } from "./Icono";
import { Ilustracion, FOTO_RETO } from "./Ilustracion";
import type { Contenido, Reto } from "@/lib/datos";

const ICONO_TIPO: Record<string, string> = { meditacion: "loto", audio: "luna", sonido: "luna", respiracion: "aire", receta: "plato", rutina: "pesa", articulo: "libro", video: "play", podcast: "play", reflexion: "pluma" };
const TIPO: Record<string, string> = { meditacion: "Meditación", audio: "Audio", sonido: "Sonido", respiracion: "Respiración", receta: "Receta", rutina: "Rutina", articulo: "Lectura", video: "Vídeo", podcast: "Podcast", reflexion: "Reflexión" };

export function EtiquetaAcceso({ acceso, bloqueado }: { acceso: string; bloqueado?: boolean }) {
  if (acceso === "gratis") return null;
  const t = acceso === "plus" ? "Plus" : acceso === "premium" ? "Premium" : acceso === "pago" ? "Programa" : "Exclusivo";
  return <span className={`etiqueta ${acceso === "plus" ? "plus" : "premium"}`}>{bloqueado && <Icono n="candado" t={11} />}{t}</span>;
}
export function Provisional({ si }: { si: boolean }) {
  return si ? <span className="etiqueta provisional" title="Contenido de ejemplo pendiente del material oficial">Provisional</span> : null;
}

export function FilaContenido({ c, nivel, contexto }: { c: Contenido; nivel: number; contexto?: string }) {
  const bloq = (c.acceso === "plus" ? 1 : c.acceso === "premium" ? 2 : 0) > nivel;
  return (
    <Link href={`/contenido/${c.id}`} className="item">
      <span className="icono-redondo"><Icono n={ICONO_TIPO[c.tipo] ?? "circulo"} /></span>
      <span className="crece">
        {contexto && <span className="antetitulo" style={{ display: "block" }}>{contexto}</span>}
        <span style={{ display: "block", fontWeight: 600 }}>{c.titulo}</span>
        <span className="mini">{TIPO[c.tipo]}{c.duracion_min ? ` · ${c.duracion_min} min` : ""}</span>
      </span>
      <span className="fila" style={{ gap: 4 }}><Provisional si={c.provisional} /><EtiquetaAcceso acceso={c.acceso} bloqueado={bloq} /></span>
      <Icono n="flecha" t={16} />
    </Link>
  );
}

export function TarjetaReto({ r, extra, grande }: { r: Reto; extra?: React.ReactNode; grande?: boolean }) {
  return (
    <Link href={`/retos/${r.slug}`} className={`cubierta ${grande ? "grande" : "media"}`}>
      {(r.portada || FOTO_RETO[r.slug]) ? <img className="fondo" src={r.portada || FOTO_RETO[r.slug]} alt="" /> : <Ilustracion clave={r.slug} />}
      <span className="fila" style={{ gap: 6, position: "absolute", top: 12, right: 12, left: 12, justifyContent: "flex-end" }}>
        {r.acceso !== "gratis" && <span className="etiqueta sobre-imagen">{r.acceso === "plus" ? "Plus" : r.acceso === "premium" ? "Premium" : "Programa"}</span>}
        {r.provisional && grande && <span className="etiqueta sobre-imagen">Provisional</span>}
      </span>
      <span className="mini" style={{ letterSpacing: ".2em", textTransform: "uppercase", fontSize: ".62rem" }}>{r.subtitulo || `${r.duracion_dias} días`}</span>
      <span className="t">{r.titulo}</span>
      {grande && <span className="mini" style={{ maxWidth: "42ch" }}>{r.descripcion}</span>}
      {extra}
    </Link>
  );
}
