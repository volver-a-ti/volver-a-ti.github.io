import Link from "next/link";
import { Icono } from "./Icono";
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

export function TarjetaReto({ r, extra }: { r: Reto; extra?: React.ReactNode }) {
  return (
    <Link href={`/retos/${r.slug}`} className="tarjeta enlace">
      <div className="fila entre"><span className="antetitulo">{r.subtitulo || `${r.duracion_dias} días`}</span><span className="fila" style={{ gap: 4 }}><Provisional si={r.provisional} /><EtiquetaAcceso acceso={r.acceso} /></span></div>
      <h3>{r.titulo}</h3>
      <p className="tenue">{r.descripcion}</p>
      {extra}
    </Link>
  );
}
