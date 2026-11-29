import { NextResponse } from "next/server";
import { supabaseServidor } from "@/lib/supabase/server";
import { stripe, urlBase } from "@/lib/stripe";

export async function POST(req: Request) {
  const st = stripe();
  if (!st) return NextResponse.json({ error: "Los pagos aún no están configurados." }, { status: 503 });
  const sb = await supabaseServidor();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const { data } = await sb.from("suscripciones").select("cliente_ext").eq("user_id", user.id).not("cliente_ext", "is", null).order("actualizado", { ascending: false }).limit(1).maybeSingle();
  if (!data?.cliente_ext) return NextResponse.json({ error: "No encontramos una suscripción." }, { status: 404 });
  const s = await st.billingPortal.sessions.create({ customer: data.cliente_ext, return_url: `${urlBase(req)}/mi-espacio/membresia`, locale: "es" });
  return NextResponse.json({ url: s.url });
}
