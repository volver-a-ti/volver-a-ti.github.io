import Link from "next/link";
import { notFound } from "next/navigation";
import { sesion } from "@/lib/datos";
import { Certificado } from "./Certificado";

export default async function PaginaCertificado({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { sb, user } = await sesion();
  const { data: r } = await sb.from("retos").select("id,titulo,subtitulo,certificado").eq("slug", slug).maybeSingle();
  if (!r) notFound();
  const [{ data: i }, { data: p }] = await Promise.all([
    sb.from("inscripciones").select("completado").eq("reto_id", r.id).eq("estado", "completada").order("completado", { ascending: false }).limit(1).maybeSingle(),
    sb.from("perfiles").select("nombre").eq("id", user.id).maybeSingle(),
  ]);
  if (!i || !r.certificado) return (<><Link href={`/retos/${slug}`} className="mini">← Volver</Link><div className="tarjeta vacio"><h3>Aún no hay certificado</h3><p className="tenue">Aparecerá aquí cuando completes todos los días del reto.</p></div></>);
  return <Certificado nombre={p?.nombre ?? ""} reto={r.titulo} subtitulo={r.subtitulo} fecha={String(i.completado)} slug={slug} />;
}
