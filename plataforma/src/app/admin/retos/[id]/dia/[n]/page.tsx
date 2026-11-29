import Link from "next/link";
import { notFound } from "next/navigation";
import { sesion } from "@/lib/supabase/server";
import { EditorBloques } from "./EditorBloques";

export default async function Dia({ params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const dia = Number(n);
  const { sb } = await sesion();
  const [{ data: r }, { data: d }, { data: cs }] = await Promise.all([
    sb.from("retos").select("id,titulo,slug,duracion_dias").eq("id", id).maybeSingle(),
    sb.from("reto_dias").select("titulo,bloques").eq("reto_id", id).eq("dia", dia).maybeSingle(),
    sb.from("contenidos").select("id,titulo,tipo").order("titulo"),
  ]);
  if (!r || !Number.isInteger(dia) || dia < 1 || dia > r.duracion_dias) notFound();
  return (
    <>
      <div className="fila entre">
        <Link href={`/admin/retos/${id}`} className="mini">← {r.titulo}</Link>
        <span className="fila">{dia > 1 && <Link className="mini" href={`/admin/retos/${id}/dia/${dia - 1}`}>← Día {dia - 1}</Link>}{dia < r.duracion_dias && <Link className="mini" href={`/admin/retos/${id}/dia/${dia + 1}`}>Día {dia + 1} →</Link>}</span>
      </div>
      <EditorBloques retoId={id} dia={dia} inicial={{ titulo: d?.titulo ?? `Día ${dia}`, bloques: d?.bloques ?? [] }} contenidos={cs ?? []} vista={`/retos/${r.slug}/dia/${dia}`} />
    </>
  );
}
