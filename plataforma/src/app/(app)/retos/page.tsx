import { sesion, type Reto } from "@/lib/datos";
import { TarjetaReto } from "@/components/Tarjetas";
import Link from "next/link";

export const metadata = { title: "Retos" };

export default async function Retos() {
  const { sb } = await sesion();
  const [{ data: retos }, { data: mias }] = await Promise.all([
    sb.from("retos").select("*").order("orden"),
    sb.from("inscripciones").select("reto_id,estado,inicio").order("creado", { ascending: false }),
  ]);
  const lista = (retos ?? []) as Reto[];
  const estado = new Map((mias ?? []).map((i) => [i.reto_id, i.estado]));
  const destacado = lista.find((r) => r.destacado);
  const mis = lista.filter((r) => estado.has(r.id));
  const resto = lista.filter((r) => r !== destacado);

  return (
    <>
      <header className="pila"><p className="antetitulo">Retos</p><h1>Desafíos guiados</h1><p className="tenue">Para crear hábitos que te acerquen a ti. Empieza cuando quieras: los días se abren a tu ritmo y puedes recuperar los que se te pasen.</p></header>
      {destacado && (
        <Link href={`/retos/${destacado.slug}`} className="portada aparece" style={{ textDecoration: "none" }}>
          <p className="antetitulo" style={{ color: "var(--oro-suave)" }}>Reto oficial</p>
          <h2 style={{ fontSize: "2.1rem" }}>{destacado.titulo}<br /><span style={{ fontStyle: "italic" }}>{destacado.subtitulo}</span></h2>
          <p className="tenue">{destacado.descripcion}</p>
          <span className="boton claro s" style={{ alignSelf: "flex-start" }}>{estado.get(destacado.id) === "activa" ? "Continuar reto" : "Comenzar reto"} →</span>
        </Link>
      )}
      {mis.length > 0 && <><div className="seccion-titulo"><h2>Mis retos</h2></div>
        {mis.map((r) => <TarjetaReto key={r.id} r={r} extra={<span className="mini">{({ activa: "En curso", pausada: "En pausa", completada: "Completado ✓", abandonada: "Lo dejaste en pausa" } as Record<string, string>)[estado.get(r.id)!]}</span>} />)}</>}
      <div className="seccion-titulo"><h2>Más retos para ti</h2></div>
      {resto.filter((r) => !estado.has(r.id)).map((r) => <TarjetaReto key={r.id} r={r} />)}
    </>
  );
}
