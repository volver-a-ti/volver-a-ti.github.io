import Link from "next/link";
import { notFound } from "next/navigation";
import { sesion, hoyLocal, type Reto } from "@/lib/datos";
import { diaDisponible } from "@/lib/plan";
import { esUrlExterna, type Bloque } from "@/lib/bloques";
import { DiaReto } from "./DiaReto";

export default async function Dia({ params }: { params: Promise<{ slug: string; n: string }> }) {
  const { slug, n } = await params;
  const dia = Number(n);
  if (!Number.isInteger(dia) || dia < 1) notFound();
  const { sb } = await sesion();
  const { data: r } = await sb.from("retos").select("*").eq("slug", slug).maybeSingle();
  if (!r) notFound();
  const reto = r as Reto;
  const hoy = await hoyLocal();
  const [{ data: d }, { data: insc }] = await Promise.all([
    sb.from("reto_dias").select("dia,titulo,bloques").eq("reto_id", reto.id).eq("dia", dia).maybeSingle(),
    sb.from("inscripciones").select("id,inicio,estado").eq("reto_id", reto.id).in("estado", ["activa", "pausada"]).maybeSingle(),
  ]);
  if (!d) return (
    <>
      <Link href={`/retos/${slug}`} className="mini">← {reto.titulo}</Link>
      <div className="tarjeta vacio"><h3>Este día es para participantes</h3><p className="tenue">Desbloquéalo para continuar.</p><Link className="boton" href={`/retos/${slug}`}>Ver opciones</Link></div>
    </>
  );
  if (insc && !diaDisponible(dia, insc.inicio, hoy)) return (
    <>
      <Link href={`/retos/${slug}`} className="mini">← {reto.titulo}</Link>
      <div className="tarjeta vacio"><h3>Día {dia}</h3><p className="tenue">Este día se abrirá más adelante. Un paso cada día.</p></div>
    </>
  );
  const { data: prog } = insc ? await sb.from("progreso_dias").select("respuestas,completado").eq("inscripcion_id", insc.id).eq("dia", dia).maybeSingle() : { data: null };

  // Prepara los bloques: URLs firmadas para audios/descargables privados y títulos de contenidos
  const bloques = (d.bloques ?? []) as Bloque[];
  const ids = bloques.flatMap((b) => (b.tipo === "contenido" && b.contenido_id ? [b.contenido_id] : []));
  const { data: cs } = ids.length ? await sb.from("contenidos").select("id,titulo,tipo,duracion_min").in("id", ids) : { data: [] };
  const fichas = Object.fromEntries((cs ?? []).map((c) => [c.id, c]));
  const urls: Record<number, string> = {};
  await Promise.all(bloques.map(async (b, i) => {
    const ruta = b.tipo === "audio" ? b.ruta : b.tipo === "descargable" ? b.url : null;
    if (!ruta) return;
    if (esUrlExterna(ruta)) urls[i] = ruta;
    else { const { data } = await sb.storage.from("contenido").createSignedUrl(ruta, 3600); if (data?.signedUrl) urls[i] = data.signedUrl; }
  }));
  const semana = reto.semanas?.length ? reto.semanas[Math.min(Math.floor((dia - 1) / 7), reto.semanas.length - 1)] : null;

  return (
    <>
      <Link href={`/retos/${slug}`} className="mini">← {reto.titulo}</Link>
      <header className="pila aparece">
        <p className="antetitulo">Día {dia} de {reto.duracion_dias}{semana ? ` · ${semana.titulo}` : ""}</p>
        <h1>{d.titulo || `Día ${dia}`}</h1>
        {reto.provisional && <p className="aviso">Contenido provisional de ejemplo, pendiente de revisión del Dr. Adam Arévalo.</p>}
        {!insc && <p className="aviso">Estás viendo este día como muestra. Para guardar tus respuestas, comienza el reto.</p>}
      </header>
      <DiaReto bloques={bloques} urls={urls} fichas={fichas} inscripcionId={insc?.id ?? null} dia={dia} total={reto.duracion_dias}
        slug={slug} previo={prog ? { respuestas: prog.respuestas ?? {}, completado: !!prog.completado } : null} certificado={reto.certificado} />
    </>
  );
}
