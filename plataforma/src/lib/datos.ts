import "server-only";
import { sesion, nivelActual, hoyLocal } from "./supabase/server";

export type Contenido = {
  id: string; tipo: string; seccion: string; categoria: string; titulo: string; resumen: string; portada: string | null;
  duracion_min: number | null; etiquetas: string[]; acceso: "gratis" | "plus" | "premium"; provisional: boolean; orden: number;
};
export type Reto = {
  id: string; slug: string; titulo: string; subtitulo: string; descripcion: string; portada: string | null; video_intro: string | null;
  duracion_dias: number; semanas: { n: number; titulo: string; descripcion: string }[]; modalidad: string; acceso: string;
  precio_cents: number | null; incluido_en: string | null; programa: string | null; destacado: boolean; certificado: boolean; comunidad: boolean; provisional: boolean; orden: number;
};
// Un solo plan de pago: «plus» y «premium» (clientas 1:1, equipo) dan el mismo acceso
export const rango = (n: string) => (n === "premium" || n === "plus" ? 1 : 0);
export const CAMPOS_CONTENIDO = "id,tipo,seccion,categoria,titulo,resumen,portada,duracion_min,etiquetas,acceso,provisional,orden";

/** Elige de forma estable un elemento por día (el mismo durante todo el día) */
export function delDia<T>(lista: T[], hoy: string, sal = 0): T | undefined {
  if (!lista.length) return undefined;
  const n = Number(hoy.replaceAll("-", "")) + sal;
  return lista[n % lista.length];
}

export async function contenidos(filtro?: { seccion?: string }) {
  const { sb } = await sesion();
  let q = sb.from("contenidos").select(CAMPOS_CONTENIDO).order("orden").order("titulo");
  if (filtro?.seccion) q = q.eq("seccion", filtro.seccion);
  const { data } = await q;
  return (data ?? []) as Contenido[];
}

/** Fechas con alguna actividad (para la constancia), últimos N días */
export async function fechasActivas(dias = 30): Promise<string[]> {
  const { sb } = await sesion();
  const hoy = await hoyLocal();
  const desde = new Date(Date.parse(hoy + "T00:00:00Z") - dias * 864e5).toISOString().slice(0, 10);
  const [h, c, d, p] = await Promise.all([
    sb.from("habito_registros").select("fecha").gte("fecha", desde).gt("valor", 0),
    sb.from("checkins").select("fecha").gte("fecha", desde),
    sb.from("diario").select("fecha").gte("fecha", desde),
    sb.from("progreso_dias").select("completado").gte("completado", desde).not("completado", "is", null),
  ]);
  const s = new Set<string>();
  h.data?.forEach((x) => s.add(x.fecha)); c.data?.forEach((x) => s.add(x.fecha)); d.data?.forEach((x) => s.add(x.fecha));
  p.data?.forEach((x) => s.add(String(x.completado).slice(0, 10)));
  return [...s];
}

export { sesion, nivelActual, hoyLocal };
