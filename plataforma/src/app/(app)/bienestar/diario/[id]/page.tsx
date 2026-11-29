import Link from "next/link";
import { notFound } from "next/navigation";
import { sesion } from "@/lib/datos";
import { EditorDiario } from "@/components/EditorDiario";

export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { sb } = await sesion();
  const { data } = await sb.from("diario").select("id,tipo,titulo,texto,emocion,intensidad,fecha").eq("id", id).maybeSingle();
  if (!data) notFound();
  return (<><Link href="/bienestar/diario" className="mini">← Mi diario</Link><EditorDiario entrada={data} /></>);
}
