import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripe, sincronizarSuscripcion } from "@/lib/stripe";
import { supabaseServicio } from "@/lib/supabase/admin";

// Único punto que concede acceso de pago: SOLO tras verificar la firma de Stripe.
export async function POST(req: Request) {
  const st = stripe(), sb = supabaseServicio(), secreto = process.env.STRIPE_WEBHOOK_SECRET;
  if (!st || !sb || !secreto) return NextResponse.json({ error: "no configurado" }, { status: 503 });
  const firma = req.headers.get("stripe-signature");
  const cuerpo = await req.text();
  let ev: Stripe.Event;
  try { ev = st.webhooks.constructEvent(cuerpo, firma ?? "", secreto); }
  catch { return NextResponse.json({ error: "firma no válida" }, { status: 400 }); }

  // Idempotencia: cada evento se procesa una sola vez
  const { error: dup } = await sb.from("stripe_eventos").insert({ id: ev.id, tipo: ev.type });
  if (dup) return NextResponse.json({ recibido: true, repetido: true });

  try {
    switch (ev.type) {
      case "checkout.session.completed": {
        const s = ev.data.object as Stripe.Checkout.Session;
        if (s.mode === "subscription" && s.subscription) {
          await sincronizarSuscripcion(sb, await st.subscriptions.retrieve(typeof s.subscription === "string" ? s.subscription : s.subscription.id));
        } else if (s.mode === "payment" && s.payment_status === "paid" && s.metadata?.user_id) {
          const { error } = await sb.from("compras").upsert({ user_id: s.metadata.user_id, tipo: s.metadata.tipo === "programa" ? "programa" : "reto",
            producto: s.metadata.producto, importe_cents: s.amount_total, moneda: s.currency, pago_ext: s.id }, { onConflict: "pago_ext" });
          if (error) throw error;
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await sincronizarSuscripcion(sb, ev.data.object as Stripe.Subscription);
        break;
      case "charge.refunded": {
        const ch = ev.data.object as Stripe.Charge;
        if (ch.refunded && ch.payment_intent) {
          const ses = await st.checkout.sessions.list({ payment_intent: typeof ch.payment_intent === "string" ? ch.payment_intent : ch.payment_intent.id, limit: 1 });
          if (ses.data[0]) await sb.from("compras").update({ estado: "reembolsada" }).eq("pago_ext", ses.data[0].id);
        }
        break;
      }
      // invoice.payment_failed: Stripe cambia la suscripción a past_due y lo recibimos en subscription.updated (recuperación de pagos: Smart Retries + correos de Stripe)
    }
  } catch (e) {
    // Si falla, se borra la marca para que Stripe reintente
    await sb.from("stripe_eventos").delete().eq("id", ev.id);
    console.error("webhook", ev.type, e);
    return NextResponse.json({ error: "error procesando" }, { status: 500 });
  }
  return NextResponse.json({ recibido: true });
}
