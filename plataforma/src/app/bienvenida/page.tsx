import { sesion } from "@/lib/supabase/server";
import { Marca } from "@/components/Icono";
import { Bienvenida } from "./Bienvenida";

export const metadata = { title: "Bienvenida" };
export default async function Pagina() {
  const { sb, user } = await sesion();
  const { data } = await sb.from("perfiles").select("nombre").eq("id", user.id).maybeSingle();
  return (
    <main className="app" style={{ paddingBottom: 40 }}>
      <header className="cabecera"><Marca /></header>
      <Bienvenida nombreInicial={data?.nombre ?? ""} />
    </main>
  );
}
