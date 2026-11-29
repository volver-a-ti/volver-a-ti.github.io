import { sesion, type Reto } from "@/lib/datos";
import { TarjetaReto } from "@/components/Tarjetas";

export const metadata = { title: "Retos" };
const ESTADO: Record<string, string> = { activa: "En curso", pausada: "En pausa", completada: "Completado ✓", abandonada: "En pausa" };

export default async function Retos() {
  const { sb } = await sesion();
  const [{ data: retos }, { data: mias }] = await Promise.all([
    sb.from("retos").select("*").order("orden"),
    sb.from("inscripciones").select("reto_id,estado,inicio").order("creado", { ascending: false }),
  ]);
  const lista = (retos ?? []) as Reto[];
  const estado = new Map((mias ?? []).map((i) => [i.reto_id, i.estado]));
  const destacado = lista.find((r) => r.destacado);
  const mis = lista.filter((r) => estado.has(r.id) && r !== destacado);
  const resto = lista.filter((r) => r !== destacado && !estado.has(r.id));
  const insignia = (r: Reto) => estado.has(r.id) ? <span className="etiqueta sobre-imagen" style={{ alignSelf: "flex-start" }}>{ESTADO[estado.get(r.id)!]}</span> : null;

  return (
    <>
      <header className="pila" style={{ paddingTop: 18 }}>
        <p className="antetitulo">Retos</p>
        <h1>Desafíos que te <em>acercan a ti</em></h1>
        <hr className="filete" />
        <p className="tenue">Empieza cuando quieras. Los días se abren a tu ritmo y puedes recuperar los que se te pasen.</p>
      </header>
      {destacado && <TarjetaReto r={destacado} grande extra={insignia(destacado)} />}
      {mis.length > 0 && <>
        <div className="seccion-titulo"><h2>Mis retos</h2></div>
        <div className="rejilla">{mis.map((r) => <TarjetaReto key={r.id} r={r} extra={insignia(r)} />)}</div>
      </>}
      <div className="seccion-titulo"><h2>Más retos para ti</h2></div>
      <div className="rejilla">{resto.map((r) => <TarjetaReto key={r.id} r={r} />)}</div>
    </>
  );
}
