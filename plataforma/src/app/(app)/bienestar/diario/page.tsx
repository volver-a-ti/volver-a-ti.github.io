import Link from "next/link";
import { sesion, hoyLocal } from "@/lib/datos";
import { TIPOS_DIARIO, preguntaDelDia } from "@/lib/catalogo";
import { Fondo } from "@/components/Ilustracion";

export const metadata = { title: "Mi diario" };
export default async function Diario() {
  const { sb } = await sesion();
  const pregunta = preguntaDelDia(await hoyLocal());
  const { data } = await sb.from("diario").select("id,tipo,titulo,texto,fecha,emocion").order("fecha", { ascending: false }).order("creado", { ascending: false }).limit(100);
  return (
    <>
      <Link href="/bienestar/interior" className="mini">← Mi interior</Link>
      <header className="portada aparece" style={{ minHeight: 240 }}><Fondo foto="/fotos/diario-escritorio.jpg" clave="diario" posicion="50% 60%" /><p className="antetitulo">Mi diario</p><h1>Un lugar <em>solo para ti</em></h1></header>
      <p className="tenue">Lo que escribes aquí es privado: ni el Dr. Adam ni el equipo pueden leerlo.</p>
      <Link href={`/bienestar/diario/nuevo?tipo=reflexion&pregunta=${encodeURIComponent(pregunta)}`} className="tarjeta destacada enlace">
        <p className="antetitulo">La pregunta de hoy</p>
        <p className="cita">{pregunta}</p>
        <span className="boton claro s" style={{ alignSelf: "flex-start" }}>Escribir</span>
      </Link>
      <div className="opciones">{Object.entries(TIPOS_DIARIO).map(([k, t]) => <Link key={k} className="opcion" style={{ textDecoration: "none" }} href={`/bienestar/diario/nuevo?tipo=${k}`}>+ {t.nombre}</Link>)}</div>
      <section className="tarjeta" style={{ paddingTop: 6, paddingBottom: 6 }}>
        {data?.length ? data.map((e) => (
          <Link key={e.id} href={`/bienestar/diario/${e.id}`} className="item">
            <span className="crece"><span className="mini">{new Date(e.fecha + "T12:00:00").toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })} · {TIPOS_DIARIO[e.tipo]?.nombre}</span><br />
              <strong>{e.titulo || e.texto.slice(0, 60) || "Sin título"}</strong></span>
          </Link>
        )) : <p className="vacio">Aún no has escrito nada. Empieza por la pregunta de hoy, aunque sea una línea.</p>}
      </section>
    </>
  );
}
