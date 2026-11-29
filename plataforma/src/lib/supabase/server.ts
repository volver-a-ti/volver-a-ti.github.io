import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

export async function supabaseServidor() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (lista) => {
        try { lista.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* desde un Server Component no se pueden escribir cookies: el proxy las refresca */ }
      },
    },
  });
}

/** Usuaria con sesión o redirección a /entrar. Cacheado por petición. */
export const sesion = cache(async () => {
  const sb = await supabaseServidor();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/entrar");
  return { sb, user };
});

export const nivelActual = cache(async (): Promise<"gratis" | "plus" | "premium"> => {
  const { sb } = await sesion();
  const { data } = await sb.rpc("nivel_acceso");
  return (data as "gratis" | "plus" | "premium") ?? "gratis";
});

/** Fecha local de la usuaria (cookie `tz` que escribe el navegador). */
export async function hoyLocal(): Promise<string> {
  const tz = (await cookies()).get("tz")?.value;
  return fechaEn(new Date(), tz);
}
export function fechaEn(d: Date, tz?: string): string {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: tz || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(d); }
  catch { return d.toISOString().slice(0, 10); }
}
