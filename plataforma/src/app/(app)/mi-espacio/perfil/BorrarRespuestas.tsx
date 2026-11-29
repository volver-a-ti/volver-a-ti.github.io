"use client";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";
export function BorrarRespuestas() {
  const router = useRouter();
  return <button className="enlace-texto" style={{ color: "var(--peligro)" }} onClick={async () => {
    if (!confirm("¿Borrar tus respuestas de bienvenida? Tus hábitos, diario y retos se mantienen.")) return;
    const sb = supabaseNavegador(); const { data: { user } } = await sb.auth.getUser(); if (!user) return;
    await sb.from("perfil_bienestar").update({ edad: null, objetivos: [], estado_emocional: null, descanso: null, actividad: null, alimentacion: null, minutos_dia: null, areas: [], preferencias: [], plan_inicial: null }).eq("user_id", user.id);
    router.refresh();
  }}>Borrar mis respuestas</button>;
}
