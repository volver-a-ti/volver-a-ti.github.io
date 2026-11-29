import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Cliente con service_role: SALTA las reglas de seguridad. Solo para el servidor y solo para:
 * - el webhook de pagos (escribir suscripciones y compras verificadas),
 * - eliminar la cuenta de la propia usuaria que lo pide.
 */
export function supabaseServicio() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
