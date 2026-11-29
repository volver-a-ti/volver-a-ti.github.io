import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServidor } from "@/lib/supabase/server";

// Enlaces de correo (confirmar cuenta, recuperar contraseña). Acepta ?code= (PKCE) o ?token_hash=&type=.
export async function GET(req: NextRequest) {
  const u = req.nextUrl;
  const sig = u.searchParams.get("siguiente") || "/hoy";
  const destino = sig.startsWith("/") && !sig.startsWith("//") ? sig : "/hoy";
  const sb = await supabaseServidor();
  const code = u.searchParams.get("code"), th = u.searchParams.get("token_hash"), type = u.searchParams.get("type") as EmailOtpType | null;
  const { error } = code ? await sb.auth.exchangeCodeForSession(code)
    : th && type ? await sb.auth.verifyOtp({ token_hash: th, type })
    : { error: new Error("sin código") };
  return NextResponse.redirect(new URL(error ? "/entrar?enlace=caducado" : destino, u.origin));
}
