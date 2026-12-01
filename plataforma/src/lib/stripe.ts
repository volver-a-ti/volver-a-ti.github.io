import "server-only";
import Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";

export function stripe(): Stripe | null {
  const k = process.env.STRIPE_SECRET_KEY;
  return k ? new Stripe(k) : null;
}
// Volver a la misma dirección desde la que llegó la persona, solo si es una de las nuestras (evita redirecciones a sitios ajenos)
const DOMINIOS = ["volverati.dradamarevalo.com", "volver-a-ti-app-roan.vercel.app"];
export const urlBase = (req: Request) => {
  const u = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? u.host;
  if (DOMINIOS.includes(host)) return `https://${host}`;
  if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) return `${u.protocol}//${host}`;
  return `https://${DOMINIOS[0]}`;
};

/** Plan que corresponde a un precio de Stripe (configurado en el panel › Planes) */
export async function planDePrecio(sb: SupabaseClient, precio: string | undefined, meta?: string): Promise<string | null> {
  if (precio && /^price_[A-Za-z0-9]+$/.test(precio)) {
    const { data } = await sb.from("planes").select("id").or(`stripe_price_mensual.eq.${precio},stripe_price_anual.eq.${precio}`).maybeSingle();
    if (data) return data.id;
  }
  return meta === "plus" || meta === "premium" ? meta : null;
}

/** Copia el estado de una suscripción de Stripe a nuestra tabla (idempotente por suscripcion_ext) */
export async function sincronizarSuscripcion(sb: SupabaseClient, s: Stripe.Subscription) {
  const userId = s.metadata?.user_id;
  if (!userId) throw new Error(`Suscripción ${s.id} sin user_id en metadata`);
  const item = s.items.data[0];
  const plan = await planDePrecio(sb, item?.price?.id, s.metadata?.plan);
  if (!plan) throw new Error(`Precio ${item?.price?.id} sin plan configurado`);
  const fin = (item as unknown as { current_period_end?: number })?.current_period_end ?? (s as unknown as { current_period_end?: number }).current_period_end;
  const { error } = await sb.from("suscripciones").upsert({
    user_id: userId, plan, proveedor: "stripe", estado: s.status, intervalo: item?.price?.recurring?.interval ?? null,
    cliente_ext: typeof s.customer === "string" ? s.customer : s.customer.id, suscripcion_ext: s.id,
    periodo_fin: fin ? new Date(fin * 1000).toISOString() : null, cancelar_al_final: s.cancel_at_period_end, actualizado: new Date().toISOString(),
  }, { onConflict: "suscripcion_ext" });
  if (error) throw error;
}
