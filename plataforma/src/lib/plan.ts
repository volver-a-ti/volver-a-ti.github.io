// Plan inicial de bienestar a partir de la bienvenida. Reglas sencillas y explicables (sin IA, sin diagnóstico).
import { HABITOS, type HabitoBase } from "./catalogo.ts";

export type Respuestas = {
  objetivos?: string[];
  areas?: string[];
  descanso?: string | null;       // 'bien' | 'regular' | 'mal'
  actividad?: string | null;      // 'nada' | 'poca' | 'regular' | 'mucha'
  alimentacion?: string | null;   // 'ordenada' | 'irregular' | 'desordenada'
  minutos_dia?: number | null;
};

export type Plan = {
  habitos: HabitoBase[];
  reto: string;          // slug sugerido
  minutos: number;
  razones: string[];     // por qué se sugiere cada cosa (transparencia)
};

export function generarPlan(r: Respuestas): Plan {
  const obj = new Set(r.objetivos ?? []);
  const areas = new Set(r.areas ?? []);
  const minutos = Math.min(Math.max(r.minutos_dia ?? 10, 5), 60);
  const elegidos: string[] = ["agua", "intencion"];
  const razones: string[] = ["Agua e intención diaria: dos gestos pequeños para empezar cada mañana."];
  const add = (c: string, razon: string) => { if (!elegidos.includes(c)) { elegidos.push(c); razones.push(razon); } };

  if (obj.has("descansar") || areas.has("descanso") || r.descanso === "mal" || r.descanso === "regular")
    add("pantallas", "Desconexión digital por la noche, porque quieres descansar mejor.");
  if (obj.has("calma") || areas.has("mente")) add("respirar", "Respiración con calma, porque buscas más tranquilidad.");
  if (obj.has("emociones") || obj.has("autoestima") || areas.has("emocional")) add("escribir", "Escribir en tu diario, para entender lo que sientes.");
  if (obj.has("movimiento") || areas.has("movimiento") || r.actividad === "nada" || r.actividad === "poca")
    add(r.actividad === "mucha" || r.actividad === "regular" ? "ejercicio" : "caminar", "Movimiento a tu ritmo, sin exigencias.");
  if (obj.has("alimentacion") || areas.has("nutricion") || r.alimentacion === "desordenada") add("comer_consciente", "Comer con atención, sin culpa ni restricciones.");
  if (obj.has("tiempo")) add("tiempo_personal", "Un rato para ti, porque quieres recuperar tu tiempo.");
  if (areas.has("digital")) add("pantallas", "Desconexión digital.");
  if (elegidos.length < 4) add("gratitud", "Gratitud al final del día, para cerrar con calma.");

  // Con poco tiempo, menos hábitos: que sea posible, no perfecto
  const max = minutos <= 10 ? 3 : minutos <= 20 ? 4 : 5;
  const habitos = elegidos.slice(0, max).map((c) => HABITOS.find((h) => h.clave === c)!).filter(Boolean);

  let reto = "eligiendote";
  if (obj.has("descansar") || r.descanso === "mal") reto = "dormir-mejor";
  else if (areas.has("digital")) reto = "desconexion-digital";
  else if (obj.has("tiempo")) reto = "tiempo-personal";

  return { habitos, reto, minutos, razones: razones.slice(0, habitos.length + 1) };
}

// ---------------------------------------------------------------- retos
/** Días transcurridos desde el inicio (el día de inicio es el día 1) */
export function diaActual(inicio: string, hoy: string): number {
  const ms = Date.parse(hoy + "T00:00:00Z") - Date.parse(inicio + "T00:00:00Z");
  return Math.floor(ms / 864e5) + 1;
}
/** Un día se abre cuando llega su fecha; los anteriores siempre se pueden recuperar (sin castigo). */
export function diaDisponible(dia: number, inicio: string, hoy: string): boolean {
  return dia <= Math.max(diaActual(inicio, hoy), 1);
}
/** Siguiente día por hacer: el primero sin completar que ya esté disponible */
export function siguienteDia(duracion: number, completados: number[], inicio: string, hoy: string): number | null {
  const hechos = new Set(completados);
  for (let d = 1; d <= duracion; d++) if (!hechos.has(d) && diaDisponible(d, inicio, hoy)) return d;
  return null;
}

// ---------------------------------------------------------------- constancia
/**
 * Indicador de constancia personal (0–100): % de días de los últimos N con al menos una actividad.
 * NO es una puntuación de salud. Perder un día no borra nada: se recalcula sobre la ventana.
 */
export function constancia(fechasConActividad: string[], hoy: string, ventana = 7): { dias: number; total: number; porcentaje: number } {
  const set = new Set(fechasConActividad);
  let dias = 0;
  for (let i = 0; i < ventana; i++) {
    const d = new Date(Date.parse(hoy + "T00:00:00Z") - i * 864e5).toISOString().slice(0, 10);
    if (set.has(d)) dias++;
  }
  return { dias, total: ventana, porcentaje: Math.round((dias / ventana) * 100) };
}

export function momentoDelDia(hora: number): "manana" | "tarde" | "noche" {
  return hora < 13 ? "manana" : hora < 19 ? "tarde" : "noche";
}
