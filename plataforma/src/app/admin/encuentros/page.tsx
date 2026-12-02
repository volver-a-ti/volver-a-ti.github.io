import { redirect } from "next/navigation";
import { sesion } from "@/lib/supabase/server";
import { Encuentros } from "./Encuentros";

export default async function Pagina() {
  const { sb } = await sesion();
  const { data: admin } = await sb.rpc("es_admin");
  if (!admin) redirect("/admin/retos");
  const { data } = await sb.from("encuentros").select("id,titulo,descripcion,fecha,duracion_min").order("fecha", { ascending: false }).limit(24);
  const { data: enlaces } = await sb.from("encuentro_enlaces").select("encuentro_id,enlace");
  const lista = (data ?? []).map((e) => ({ ...e, enlace: enlaces?.find((x) => x.encuentro_id === e.id)?.enlace ?? "" }));
  return (
    <>
      <h1>Encuentros en vivo</h1>
      <p className="tenue">Tu encuentro mensual para Plus. Todas las personas ven el título y la fecha (como invitación a Plus); el enlace para entrar solo lo ve quien tiene Plus.</p>
      <Encuentros lista={lista} />
    </>
  );
}
