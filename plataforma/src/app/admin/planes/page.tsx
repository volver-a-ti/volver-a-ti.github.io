import { sesion } from "@/lib/supabase/server";
import { Planes } from "./Planes";
export default async function Pagina() {
  const { sb } = await sesion();
  const [{ data: planes }, { data: aj }] = await Promise.all([sb.from("planes").select("*").order("orden"), sb.from("ajustes_app").select("*").eq("id", 1).maybeSingle()]);
  return (<><h1>Planes y ajustes</h1><Planes planes={planes ?? []} ajustes={aj} stripe={!!process.env.STRIPE_SECRET_KEY} /></>);
}
