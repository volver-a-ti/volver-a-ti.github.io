import { redirect } from "next/navigation";
import { sesion } from "@/lib/supabase/server";
import { BarraInferior } from "@/components/BarraInferior";
import { RegistroVisita } from "@/components/RegistroVisita";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const { sb, user } = await sesion();
  const { data } = await sb.from("perfil_bienestar").select("onboarding_completo").eq("user_id", user.id).maybeSingle();
  if (!data?.onboarding_completo) redirect("/bienvenida");
  return (
    <>
      <main className="app">{children}</main>
      <BarraInferior />
      <RegistroVisita />
    </>
  );
}
