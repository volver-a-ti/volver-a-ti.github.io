import { sesion } from "@/lib/supabase/server";
import { Mensajes } from "./Mensajes";
export default async function Pagina() {
  const { sb } = await sesion();
  const { data } = await sb.from("mensajes_dia").select("id,fecha,texto,provisional").order("fecha", { ascending: false }).limit(60);
  return (<><h1>Mensajes del día</h1><p className="tenue">Aparecen en Hoy. Prográmalos con antelación; si un día no tiene mensaje, se muestra el más reciente.</p><Mensajes lista={data ?? []} /></>);
}
