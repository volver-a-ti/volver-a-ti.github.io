import Link from "next/link";
import { notFound } from "next/navigation";
import { sesion, CAMPOS_CONTENIDO, type Contenido } from "@/lib/datos";
import { esUrlExterna } from "@/lib/bloques";
import { EtiquetaAcceso, Provisional } from "@/components/Tarjetas";
import { Respiracion, Rutina, Favorito, MarcarVisto } from "./Interactivos";
import { FOTO_CONTENIDO, FOTO_SECCION } from "@/components/Ilustracion";
import { Volver } from "@/components/Volver";

type Cuerpo = {
  texto?: string; audio_pendiente?: boolean;
  patron?: { inhala: number; sostiene: number; exhala: number; pausa: number }; ciclos?: number;
  porciones?: number; ingredientes?: { cantidad: string; nombre: string }[]; pasos?: (string | { nombre: string; segundos: number; detalle?: string })[];
  alergenos?: string[]; nutricion?: Record<string, string> | null; nivel?: string; equipamiento?: string[]; advertencias?: string;
};

export default async function PaginaContenido({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ primera?: string }> }) {
  const { id } = await params;
  const primera = !!(await searchParams).primera;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { sb, user } = await sesion();
  const { data: c } = await sb.from("contenidos").select(CAMPOS_CONTENIDO).eq("id", id).maybeSingle();
  if (!c) notFound();
  const k = c as Contenido;
  const [{ data: det }, { data: fav }] = await Promise.all([
    sb.from("contenido_detalle").select("media,cuerpo").eq("contenido_id", id).maybeSingle(),
    sb.from("favoritos").select("contenido_id").eq("user_id", user.id).eq("contenido_id", id).maybeSingle(),
  ]);
  const volver = `/bienestar/${k.seccion}`;

  if (!det) return (
    <>
      <Volver alternativa={volver} />
      <header className="pila"><EtiquetaAcceso acceso={k.acceso} bloqueado /><h1>{k.titulo}</h1><p className="tenue">{k.resumen}</p></header>
      <div className="tarjeta suave pila"><p>Este contenido forma parte de Volver a Ti {k.acceso === "plus" ? "Plus" : "Premium"}.</p><Link className="boton" href="/mi-espacio/membresia">Ver membresías</Link></div>
    </>
  );
  const cu = (det.cuerpo ?? {}) as Cuerpo;
  let media: string | null = null;
  if (det.media) media = esUrlExterna(det.media) ? det.media : (await sb.storage.from("contenido").createSignedUrl(det.media, 3 * 3600)).data?.signedUrl ?? null;
  const esVideo = media && /\.(mp4|webm|mov)(\?|$)/i.test(media.split("?")[0] + "?");

  return (
    <>
      <div className="fila entre"><Volver alternativa={volver} /><Favorito id={id} inicial={!!fav} /></div>
      {(k.portada || FOTO_CONTENIDO[id] || FOTO_SECCION[k.seccion]) && <img src={k.portada || FOTO_CONTENIDO[id] || FOTO_SECCION[k.seccion]} alt="" style={{ width: "100%", height: 240, objectFit: "cover", borderRadius: "var(--radio)" }} />}
      <header className="pila aparece">
        <div className="fila" style={{ gap: 6 }}><span className="antetitulo">{k.categoria}</span><EtiquetaAcceso acceso={k.acceso} /><Provisional si={k.provisional} /></div>
        <h1>{k.titulo}</h1>
        <p className="tenue">{k.resumen}{k.duracion_min ? ` · ${k.duracion_min} min` : ""}</p>
      </header>
      <MarcarVisto id={id} tipo={k.tipo} seccion={k.seccion} />

      {media && (esVideo ? <video src={media} controls playsInline preload="metadata" style={{ width: "100%", borderRadius: 16 }} />
        : <section className="tarjeta"><audio src={media} controls preload="metadata" style={{ width: "100%" }} /><p className="mini">Puedes seguir escuchando con la pantalla bloqueada si tu dispositivo lo permite.</p></section>)}
      {!media && cu.audio_pendiente && <p className="aviso">Audio pendiente de grabación por el Dr. Adam Arévalo. Mientras tanto, puedes seguir la guía escrita.</p>}

      {k.tipo === "respiracion" && cu.patron && <Respiracion patron={cu.patron} ciclos={cu.ciclos ?? 8} minutos={k.duracion_min} final={primera ? { antetitulo: "Tu primer momento", titulo: "Acabas de volver a ti.", texto: "Así de sencillo es empezar: unos minutos al día, a tu ritmo. Tu día ya está preparado.", href: "/hoy", boton: "Ir a mi día" } : undefined} />}
      {k.tipo === "rutina" && cu.pasos && <Rutina pasos={cu.pasos as { nombre: string; segundos: number; detalle?: string }[]} advertencias={cu.advertencias} nivel={cu.nivel} equipamiento={cu.equipamiento} />}

      {k.tipo === "receta" && (
        <>
          <section className="tarjeta">
            <h3>Ingredientes{cu.porciones ? ` · ${cu.porciones} ${cu.porciones === 1 ? "porción" : "porciones"}` : ""}</h3>
            {cu.ingredientes?.map((i) => <div key={i.nombre} className="item"><span className="crece">{i.nombre}</span><span className="mini">{i.cantidad}</span></div>)}
          </section>
          <section className="tarjeta"><h3>Preparación</h3><ol style={{ margin: 0, paddingLeft: 20 }} className="pila">{(cu.pasos as string[] | undefined)?.map((p) => <li key={p}>{p}</li>)}</ol></section>
          {cu.alergenos?.length ? <p className="aviso">Contiene o puede contener: {cu.alergenos.join(", ")}.</p> : null}
          {cu.nutricion ? <section className="tarjeta suave"><h3>Información nutricional (verificada)</h3>{Object.entries(cu.nutricion).map(([a, b]) => <p key={a} className="tenue">{a}: {b}</p>)}</section>
            : <p className="mini">Sin información nutricional: solo la mostramos cuando está verificada.</p>}
        </>
      )}
      {cu.texto && k.tipo !== "receta" && <section className="tarjeta">{cu.texto.split("\n").map((p, i) => <p key={i}>{p || " "}</p>)}</section>}
    </>
  );
}
