import Link from "next/link";
import { notFound } from "next/navigation";
import { sesion } from "@/lib/supabase/server";
import { EditorReto } from "./EditorReto";

export default async function Reto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb } = await sesion();
  const [{ data: r }, { data: dias }, { data: ediciones }] = await Promise.all([
    sb.from("retos").select("*").eq("id", id).maybeSingle(),
    sb.from("reto_dias").select("dia,titulo,bloques").eq("reto_id", id).order("dia"),
    sb.from("ediciones").select("*").eq("reto_id", id).order("inicio"),
  ]);
  if (!r) notFound();
  return (
    <>
      <Link href="/admin/retos" className="mini">← Retos</Link>
      <EditorReto reto={r} ediciones={ediciones ?? []} />
      <section className="tarjeta">
        <h3>Días</h3>
        <table className="tabla"><tbody>{(dias ?? []).map((d) => (
          <tr key={d.dia}><td style={{ width: 60 }}>Día {d.dia}</td><td><Link href={`/admin/retos/${id}/dia/${d.dia}`}>{d.titulo || "(sin título)"}</Link></td><td className="mini">{(d.bloques as unknown[]).length} bloques</td></tr>
        ))}</tbody></table>
        {(dias?.length ?? 0) < r.duracion_dias && <p className="aviso">Faltan {r.duracion_dias - (dias?.length ?? 0)} días por crear. Ábrelos desde aquí: <Link href={`/admin/retos/${id}/dia/${(dias?.length ?? 0) + 1}`}>día {(dias?.length ?? 0) + 1}</Link></p>}
      </section>
    </>
  );
}
