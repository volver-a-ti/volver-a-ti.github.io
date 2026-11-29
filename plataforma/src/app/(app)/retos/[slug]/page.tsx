import { Ilustracion, TONO_SECCION, FOTO_RETO } from "@/components/Ilustracion";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sesion, hoyLocal, type Reto } from "@/lib/datos";
import { diaDisponible } from "@/lib/plan";
import { EtiquetaAcceso, Provisional } from "@/components/Tarjetas";
import { Icono } from "@/components/Icono";
import { AccionesReto } from "./AccionesReto";

export default async function DetalleReto({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { sb } = await sesion();
  const { data } = await sb.from("retos").select("*").eq("slug", slug).maybeSingle();
  if (!data) notFound();
  const r = data as Reto;
  const hoy = await hoyLocal();
  const [{ data: puede }, { data: dias }, { data: insc }, { data: ediciones }] = await Promise.all([
    sb.rpc("puede_ver_reto", { rid: r.id }),
    sb.from("reto_dias").select("dia,titulo").eq("reto_id", r.id).order("dia"),
    sb.from("inscripciones").select("id,inicio,estado,edicion_id").eq("reto_id", r.id).order("creado", { ascending: false }).limit(1).maybeSingle(),
    sb.from("ediciones").select("id,nombre,inicio,cupo").eq("reto_id", r.id).eq("abierta", true).gte("inicio", hoy).order("inicio"),
  ]);
  const activa = insc && (insc.estado === "activa" || insc.estado === "pausada") ? insc : null;
  const { data: prog } = activa ? await sb.from("progreso_dias").select("dia").eq("inscripcion_id", activa.id).not("completado", "is", null) : { data: [] };
  const hechos = new Set((prog ?? []).map((p) => p.dia));
  const titulos = new Map((dias ?? []).map((d) => [d.dia, d.titulo]));
  const semanas = r.semanas?.length ? r.semanas : [{ n: 1, titulo: "", descripcion: "" }];
  const porSemana = r.semanas?.length ? 7 : r.duracion_dias;

  return (
    <>
      <Link href="/retos" className="mini">← Retos</Link>
      <section className="portada aparece" style={{ minHeight: 280 }}>
        {(r.portada || FOTO_RETO[r.slug]) ? <img className="ilustracion" style={{ objectFit: "cover", position: "absolute", inset: 0, width: "100%", height: "100%" }} src={r.portada || FOTO_RETO[r.slug]} alt="" /> : <Ilustracion clave={r.slug} />}
        <div className="fila" style={{ gap: 6 }}><EtiquetaAcceso acceso={r.acceso} /><Provisional si={r.provisional} /></div>
        <h1 style={{ fontSize: "2.4rem" }}>{r.titulo}</h1>
        <p className="antetitulo" style={{ color: "var(--champan-suave)" }}>{r.subtitulo || `${r.duracion_dias} días`} · {r.modalidad === "individual" ? "Individual" : r.modalidad === "grupal" ? "Grupal" : "Individual o en grupo"}</p>
        <p className="tenue">{r.descripcion}</p>
      </section>
      {r.video_intro && <video src={r.video_intro} controls playsInline style={{ width: "100%", borderRadius: 16 }} />}
      {r.provisional && <p className="aviso">Este reto contiene contenido provisional de ejemplo, pendiente del material oficial del Dr. Adam Arévalo.</p>}

      <AccionesReto reto={{ id: r.id, slug: r.slug, acceso: r.acceso, precio_cents: r.precio_cents, incluido_en: r.incluido_en, titulo: r.titulo }}
        puede={!!puede} inscripcion={activa} completado={insc?.estado === "completada"} ediciones={ediciones ?? []} hechos={hechos.size} total={r.duracion_dias} />

      {semanas.map((s, si) => {
        const desde = si * porSemana + 1, hasta = Math.min(r.duracion_dias, (si + 1) * porSemana);
        return (
          <section key={s.n} className="tarjeta">
            {s.titulo && <><p className="antetitulo">Semana {s.n}</p><h3>{s.titulo}</h3><p className="tenue">{s.descripcion}</p></>}
            {Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i).map((d) => {
              const abierto = activa ? diaDisponible(d, activa.inicio, hoy) && (puede || d === 1) : d === 1;
              const contenido = (
                <>
                  <span className={`check`} aria-hidden style={{ background: hechos.has(d) ? "var(--acento)" : undefined, borderColor: hechos.has(d) ? "var(--acento)" : undefined }}>{hechos.has(d) ? <Icono n="check" t={15} /> : null}</span>
                  <span className="crece"><span className="mini">Día {d}</span><br />{titulos.get(d) ?? (puede ? "" : "Contenido para participantes")}</span>
                  {abierto ? <Icono n="flecha" t={16} /> : <Icono n="candado" t={16} />}
                </>
              );
              return abierto ? <Link key={d} className="item" href={`/retos/${r.slug}/dia/${d}`}>{contenido}</Link> : <div key={d} className="item" style={{ opacity: .6 }}>{contenido}</div>;
            })}
          </section>
        );
      })}
    </>
  );
}
