import { NextResponse } from "next/server";
import { supabaseServidor } from "@/lib/supabase/server";
import { supabaseServicio } from "@/lib/supabase/admin";

// Elimina la cuenta de QUIEN LO PIDE (nunca la de otra persona). El borrado en cascada elimina todos sus datos.
export async function POST(req: Request) {
  const sb = await supabaseServidor();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { confirmacion } = await req.json().catch(() => ({}));
  if (confirmacion !== "ELIMINAR") return NextResponse.json({ error: "Falta la confirmación." }, { status: 400 });
  const { data: adm } = await sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (adm) return NextResponse.json({ error: "Una cuenta de administración no puede eliminarse desde aquí." }, { status: 403 });
  const { data: sub } = await sb.from("suscripciones").select("id").eq("user_id", user.id).in("estado", ["active", "trialing", "past_due"]).eq("cancelar_al_final", false).limit(1).maybeSingle();
  if (sub) return NextResponse.json({ error: "Primero cancela tu suscripción en Membresía para que no se te siga cobrando." }, { status: 409 });
  const srv = supabaseServicio();
  if (!srv) return NextResponse.json({ error: "No disponible en este momento. Escríbenos y lo haremos por ti." }, { status: 503 });
  // Archivos propios (notas de voz de la app 1:1)
  const { data: archivos } = await srv.storage.from("recursos").list(`${user.id}/voz`);
  if (archivos?.length) await srv.storage.from("recursos").remove(archivos.map((a) => `${user.id}/voz/${a.name}`));
  const { error } = await srv.auth.admin.deleteUser(user.id);
  if (error) return NextResponse.json({ error: "No se pudo eliminar. Inténtalo más tarde." }, { status: 500 });
  return NextResponse.json({ eliminada: true });
}
