import { redirect } from "next/navigation";
import { sesion } from "@/lib/supabase/server";
import { Marca } from "@/components/Icono";
import { Bienvenida } from "./Bienvenida";

export const metadata = { title: "Bienvenida" };
export default async function Pagina({ searchParams }: { searchParams: Promise<{ editar?: string }> }) {
  const { sb, user } = await sesion();
  // La bienvenida es solo la primera vez: si ya la hizo, va directo a su día (salvo que quiera responder de nuevo)
  const { editar } = await searchParams;
  if (!editar) {
    const { data: hecha } = await sb.from("perfil_bienestar").select("onboarding_completo").eq("user_id", user.id).maybeSingle();
    if (hecha?.onboarding_completo) redirect("/hoy");
  }
  const { data } = await sb.from("perfiles").select("nombre").eq("id", user.id).maybeSingle();
  return (
    <main className="app" style={{ paddingBottom: 40 }}>
      <header className="cabecera"><Marca /></header>
      <Bienvenida nombreInicial={data?.nombre ?? ""} />
    </main>
  );
}
