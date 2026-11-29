import { NextResponse } from "next/server";
import { supabaseServidor } from "@/lib/supabase/server";

// Exportación de datos personales. Usa la sesión de la propia usuaria: las reglas RLS garantizan que solo sale lo suyo.
const TABLAS = ["perfiles", "perfil_bienestar", "habitos", "habito_registros", "checkins", "diario", "sueno", "inscripciones", "progreso_dias", "favoritos", "historial", "suscripciones", "compras", "accesos_manuales"];
export async function GET() {
  const sb = await supabaseServidor();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const datos: Record<string, unknown> = { exportado: new Date().toISOString(), cuenta: { id: user.id, email: user.email, creada: user.created_at } };
  for (const t of TABLAS) {
    const { data, error } = await sb.from(t).select("*");
    datos[t] = error ? { error: "no disponible" } : data;
  }
  return new NextResponse(JSON.stringify(datos, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="volver-a-ti-mis-datos.json"`, "Cache-Control": "no-store" },
  });
}
