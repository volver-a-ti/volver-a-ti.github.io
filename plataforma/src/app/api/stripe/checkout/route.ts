import { NextResponse } from "next/server";
import { supabaseServidor } from "@/lib/supabase/server";
import { stripe, urlBase } from "@/lib/stripe";

// Prueba gratis: STRIPE_DIAS_PRUEBA=7 la activa (solo una vez por persona)
const diasPrueba = () => { const n = Number(process.env.STRIPE_DIAS_PRUEBA); return Number.isInteger(n) && n > 0 && n <= 30 ? n : 0; };
async function yaProbo(sb: Awaited<ReturnType<typeof supabaseServidor>>, uid: string) {
  const { count } = await sb.from("suscripciones").select("id", { count: "exact", head: true }).eq("user_id", uid);
  return (count ?? 0) > 0;
}

type Cuerpo = { tipo: "plan"; plan: "plus" | "premium"; intervalo: "mes" | "anio" } | { tipo: "reto"; retoId: string };

export async function POST(req: Request) {
  const st = stripe();
  if (!st) return NextResponse.json({ error: "Los pagos aún no están configurados." }, { status: 503 });
  const sb = await supabaseServidor();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  let c: Cuerpo; try { c = await req.json(); } catch { return NextResponse.json({ error: "Petición no válida" }, { status: 400 }); }
  const base = urlBase(req);

  // Reutiliza el cliente de Stripe si ya existe
  const { data: previa } = await sb.from("suscripciones").select("cliente_ext").eq("user_id", user.id).not("cliente_ext", "is", null).limit(1).maybeSingle();
  const cliente = previa?.cliente_ext ? { customer: previa.cliente_ext } : { customer_email: user.email };

  if (c.tipo === "plan") {
    if (c.plan !== "plus" && c.plan !== "premium") return NextResponse.json({ error: "Plan no válido" }, { status: 400 });
    const { data: p } = await sb.from("planes").select("stripe_price_mensual,stripe_price_anual,activo").eq("id", c.plan).maybeSingle();
    const precio = c.intervalo === "anio" ? p?.stripe_price_anual : p?.stripe_price_mensual;
    if (!p?.activo || !precio) return NextResponse.json({ error: "Este plan aún no tiene precio configurado en Stripe." }, { status: 503 });
    const { data: activa } = await sb.from("suscripciones").select("id").eq("user_id", user.id).in("estado", ["active", "trialing", "past_due"]).limit(1).maybeSingle();
    if (activa) return NextResponse.json({ error: "Ya tienes una suscripción activa. Cámbiala desde «Gestionar pago»." }, { status: 409 });
    const s = await st.checkout.sessions.create({
      mode: "subscription", ...cliente, client_reference_id: user.id, line_items: [{ price: precio, quantity: 1 }],
      subscription_data: { metadata: { user_id: user.id, plan: c.plan }, ...(diasPrueba() && !(await yaProbo(sb, user.id)) ? { trial_period_days: diasPrueba() } : {}) }, metadata: { user_id: user.id, tipo: "plan", plan: c.plan },
      allow_promotion_codes: true, locale: "es",
      success_url: `${base}/mi-espacio/membresia?ok=1`, cancel_url: `${base}/mi-espacio/membresia?cancelado=1`,
    });
    return NextResponse.json({ url: s.url });
  }

  // Reto o programa de pago único
  const { data: r } = await sb.from("retos").select("id,slug,titulo,acceso,precio_cents,stripe_price").eq("id", c.retoId).maybeSingle();
  if (!r || r.acceso !== "pago" || (!r.stripe_price && !r.precio_cents)) return NextResponse.json({ error: "Este reto no está a la venta." }, { status: 400 });
  const s = await st.checkout.sessions.create({
    mode: "payment", ...(previa?.cliente_ext ? { customer: previa.cliente_ext } : { customer_email: user.email, customer_creation: "always" as const }),
    client_reference_id: user.id, allow_promotion_codes: true, locale: "es",
    line_items: [r.stripe_price ? { price: r.stripe_price, quantity: 1 } : { quantity: 1, price_data: { currency: "usd", unit_amount: r.precio_cents!, product_data: { name: r.titulo } } }],
    metadata: { user_id: user.id, tipo: "reto", producto: r.id },
    success_url: `${base}/retos/${r.slug}?pago=ok`, cancel_url: `${base}/retos/${r.slug}`,
  });
  return NextResponse.json({ url: s.url });
}
