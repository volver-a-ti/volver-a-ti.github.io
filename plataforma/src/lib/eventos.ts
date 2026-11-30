"use client";
import { supabaseNavegador } from "./supabase/client";

// Analítica propia y respetuosa: SOLO nombres de acciones y datos no sensibles.
// Nunca enviar: textos del diario, emociones, sueño, respuestas, salud, títulos de contenidos íntimos.
const PERMITIDOS = new Set([
  "abrir_app", "metodo_solicitud", "bienvenida_completa", "checkin", "habito_registrado", "agua_registrada", "iniciar_reto", "completar_dia_reto", "completar_reto",
  "abrir_contenido", "completar_contenido", "diario_guardado", "sueno_registrado", "necesito_hoy", "ver_planes", "iniciar_pago", "compartir_logro", "comunidad_aviso",
]);

export async function registrar(nombre: string, props: Record<string, string | number | boolean> = {}) {
  if (!PERMITIDOS.has(nombre)) return;
  try {
    const sb = supabaseNavegador();
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return;
    await sb.from("eventos").insert({ user_id: session.user.id, nombre, props });
  } catch { /* la analítica nunca debe romper la experiencia */ }
}
