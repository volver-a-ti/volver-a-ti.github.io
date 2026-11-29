import { Ilustracion, TONO_SECCION, FOTO_RETO } from "@/components/Ilustracion";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sesion, hoyLocal, type Reto } from "@/lib/datos";
import { diaDisponible } from "@/lib/plan";
import { EtiquetaAcceso, Provisional } from "@/components/Tarjetas";
import { Icono } from "@/components/Icono";
import { AccionesReto } from "./AccionesReto";
import { Volver } from "@/components/Volver";

export default async function DetalleReto({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { sb } = await sesion();
  const { data } = await sb.from("retos").select("*").eq("slug", slug).maybeSingle();
  if (!data) notFound();
  const r = data as Reto;
  const hoy = await hoyLocal();
  const [{ data: puede }, { data: dias }, { data: insc }, { data: ediciones }] = await Promise.all([
    sb.rpc("puede_ver_reto", { rid: r.id }),
    // Títulos visibles para todas (solo el título); si la función aún no existe, se usan los días que pueda leer
    sb.rpc("titulos_reto", { rid: r.id }).then(async (res) => res.error ? await sb.from("reto_dias").select("dia,titulo").eq("reto_id", r.id).order("dia") : res),
    sb.from("inscripciones").select("id,inicio,estado,edicion_id").eq("reto_id", r.id).order("creado", { ascending: false }).limit(1).maybeSingle(),
    sb.from("ediciones").select("id,nombre,inicio,cupo").eq("reto_id", r.id).eq("abierta", true).gte("inicio", hoy).order("inicio"),
  ]);
  const activa = insc && (insc.estado === "activa" || insc.estado === "pausada") ? insc : null;
  const { data: prog } = activa ? await sb.from("progreso_dias").select("dia").eq("inscripcion_id", activa.id).not("completado", "is", null) : { data: [] };
  const hechos = new Set((prog ?? []).map((p) => p.dia));
  const titulos = new Map<number, string>(((dias ?? []) as { dia: number; titulo: string }[]).map((d) => [d.dia, d.titulo]));
  const semanas = r.semanas?.length ? r.semanas : [{ n: 1, titulo: "", descripcion: "" }];
  const porSemana = r.semanas?.length ? 7 : r.duracion_dias;

  return (
    <>
      <Volver alternativa="/retos" texto="Volver" />
      <section className="portada aparece" style={{ minHeight: 280 }}>
        {(r.portada || FOTO_RETO[r.slug]) ? <img className="ilustracion" style={{ objectFit: "cover", position: "absolute", inset: 0, width: "100%", height: "100%" }} src={r.portada || FOTO_RETO[r.slug]} alt="" /> : <Ilustracion clave={r.slug} />}
        <div className="fila" style={{ gap: 6 }}><EtiquetaAcceso acceso={r.acceso} /><Provisional si={r.provisional} /></div>
        <h1 style={{ fontSize: "2.4rem" }}>{r.titulo}</h1>
        <p className="antetitulo" style={{ color: "var(--champan-suave)" }}>{r.subtitulo || `${r.duracion_dias} días`} · {r.modalidad === "individual" ? "Individual" : r.modalidad === "grupal" ? "Grupal" : "Individual o en grupo"}</p>
        <p className="tenue">{r.descripcion}</p>
      </section>
      {r.video_intro && <video src={r.video_intro} controls playsInline style={{ width: "100%", borderRadius: 16 }} />}

      <AccionesReto reto={{ id: r.id, slug: r.slug, acceso: r.acceso, precio_cents: r.precio_cents, incluido_en: r.incluido_en, titulo: r.titulo }}
        puede={!!puede} inscripcion={activa} completado={insc?.estado === "completada"} ediciones={ediciones ?? []} hechos={hechos.size} total={r.duracion_dias} />

      {semanas.map((s, si) => {
        const desde = si * porSemana + 1, hasta = Math.min(r.duracion_dias, (si + 1) * porSemana);
        const dias = Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
        const hechosSemana = dias.filter((d) => hechos.has(d)).length;
        const siguiente = activa ? dias.find((d) => !hechos.has(d)) : undefined;
        const abrirSemana = si === 0 ? !activa || siguiente !== undefined : siguiente !== undefined && dias[0] <= (activa ? Math.max(...[...hechos, 0]) + 1 : 1);
        return (
          <div key={s.n} className="pila" style={{ gap: 14 }}>
            <details className="tarjeta" open={abrirSemana || semanas.length === 1}>
              <summary className="fila entre">
                <span className="crece">
                  {s.titulo ? <><span className="antetitulo">Semana {s.n} · {dias.length} días</span><br /><strong style={{ fontFamily: "var(--display)", fontWeight: 400, fontSize: "1.35rem" }}>{s.titulo}</strong></>
                    : <span className="antetitulo">{r.duracion_dias} días</span>}
                </span>
                {activa ? <span className="mini">{hechosSemana}/{dias.length}</span> : <Icono n="flecha" t={16} />}
              </summary>
              {s.descripcion && <p className="tenue" style={{ marginTop: 8 }}>{s.descripcion}</p>}
              <div style={{ marginTop: 6 }}>
                {dias.map((d) => {
                  const abierto = activa ? diaDisponible(d, activa.inicio, hoy) && (puede || d === 1) : d === 1;
                  const fila = (
                    <>
                      <span className="check" aria-hidden style={{ background: hechos.has(d) ? "var(--acento)" : undefined, borderColor: hechos.has(d) ? "var(--acento)" : undefined }}>{hechos.has(d) ? <Icono n="check" t={15} /> : null}</span>
                      <span className="crece"><span className="mini">Día {d}{d === 1 && !activa ? " · ábrelo ahora" : ""}</span><br />{titulos.get(d) ?? `Día ${d}`}</span>
                      {abierto ? <Icono n="flecha" t={16} /> : !puede ? <span style={{ color: "var(--texto-2)", opacity: .6 }}><Icono n="candado" t={14} /></span> : <span className="mini">Pronto</span>}
                    </>
                  );
                  return abierto ? <Link key={d} className="item" href={`/retos/${r.slug}/dia/${d}`}>{fila}</Link> : <div key={d} className="item">{fila}</div>;
                })}
              </div>
            </details>
            {si === 0 && !puede && r.duracion_dias > 1 && (
              <Link href={`/mi-espacio/membresia?reto=${r.slug}`} className="tarjeta destacada enlace">
                <p className="antetitulo">El resto del viaje</p>
                <h3>Continúa con {r.duracion_dias - 1} días más</h3>
                <span className="boton claro s" style={{ alignSelf: "flex-start" }}>Desbloquear con Volver a Ti {r.acceso === "premium" ? "Premium" : "Plus"}</span>
              </Link>
            )}
          </div>
        );
      })}
    </>
  );
}
