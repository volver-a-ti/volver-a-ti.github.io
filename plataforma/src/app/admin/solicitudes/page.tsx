import { redirect } from "next/navigation";
import { sesion } from "@/lib/supabase/server";
import { Solicitudes } from "./Solicitudes";

export default async function Pagina() {
  const { sb } = await sesion();
  const { data: admin } = await sb.rpc("es_admin");
  if (!admin) redirect("/admin/retos");
  const { data } = await sb.from("solicitudes_metodo").select("id,nombre,contacto,motivo,disponibilidad,estado,nota_interna,creado").order("creado", { ascending: false }).limit(200);
  return (
    <>
      <h1>Solicitudes del Método</h1>
      <p className="tenue">Personas que pidieron una entrevista para el acompañamiento privado. Solo tú puedes ver esta lista.</p>
      <Solicitudes lista={data ?? []} />
    </>
  );
}
