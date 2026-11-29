import Link from "next/link";
import { sesion, hoyLocal, fechasActivas } from "@/lib/datos";
import { constancia } from "@/lib/plan";

export const metadata = { title: "Mi progreso" };
export default async function Progreso() {
  const { sb } = await sesion();
  const hoy = await hoyLocal();
  const desde = new Date(Date.parse(hoy + "T00:00:00Z") - 29 * 864e5).toISOString().slice(0, 10);
  const [activas, { data: habitos }, { data: regs }, { data: insc }, { count: nDiario }, { count: nCheck }] = await Promise.all([
    fechasActivas(30), sb.from("habitos").select("id,nombre,meta").eq("activo", true).order("orden"),
    sb.from("habito_registros").select("habito_id,valor,fecha").gte("fecha", desde),
    sb.from("inscripciones").select("estado,retos(titulo,slug)"),
    sb.from("diario").select("id", { count: "exact", head: true }), sb.from("checkins").select("id", { count: "exact", head: true }),
  ]);
  const c7 = constancia(activas, hoy, 7), c30 = constancia(activas, hoy, 30);
  const completados = (insc ?? []).filter((i) => i.estado === "completada");
  const logros = [
    [nCheck! > 0, "Primer registro de cómo te sientes"], [nDiario! > 0, "Primera página de tu diario"], [c7.dias >= 3, "3 días de cuidado en una semana"],
    [c30.dias >= 10, "10 días de cuidado en un mes"], [(insc ?? []).length > 0, "Empezaste un reto"], [completados.length > 0, "Completaste un reto"],
  ] as const;
  return (
    <>
      <Link href="/mi-espacio" className="mini">← Mi espacio</Link>
      <header className="pila"><p className="antetitulo">Mi progreso</p><h1>Lo que has hecho por ti</h1></header>
      <section className="tarjeta">
        <div className="kpis">
          <div className="kpi"><strong>{c7.dias}/7</strong><span className="mini">días esta semana</span></div>
          <div className="kpi"><strong>{c30.dias}/30</strong><span className="mini">días este mes</span></div>
          <div className="kpi"><strong>{completados.length}</strong><span className="mini">retos completados</span></div>
        </div>
        <p className="mini">Tu indicador de constancia cuenta los días con al menos una actividad. No es una puntuación de salud.</p>
      </section>
      <section className="tarjeta">
        <h3>Últimos 30 días</h3>
        {activas.length === 0 && <div className="fila entre"><p className="tenue">Haz tu primera práctica y aquí verás tu avance.</p><Link className="boton s" href="/hoy">Empezar</Link></div>}
        <div className="puntos">{Array.from({ length: 30 }, (_, i) => { const f = new Date(Date.parse(desde + "T00:00:00Z") + i * 864e5).toISOString().slice(0, 10); return <span key={f} className={`punto ${activas.includes(f) ? "si" : ""}`}>{Number(f.slice(8))}</span>; })}</div>
      </section>
      <section className="tarjeta">
        <h3>Tus hábitos este mes</h3>
        {(habitos ?? []).map((h) => {
          const dias = (regs ?? []).filter((r) => r.habito_id === h.id && r.valor >= h.meta).length;
          return <div key={h.id} className="pila" style={{ gap: 4 }}><div className="fila entre"><span>{h.nombre}</span><span className="mini">{dias} de 30 días</span></div><div className="barra-progreso"><span style={{ width: `${(dias / 30) * 100}%` }} /></div></div>;
        })}
      </section>
      <section className="tarjeta">
        <h3>Logros</h3>
        {logros.map(([ok, t]) => <div key={t} className="item" style={{ opacity: ok ? 1 : .45 }}><span aria-hidden>{ok ? "✦" : "·"}</span><span className="crece">{t}</span>{ok && <span className="etiqueta">Conseguido</span>}</div>)}
      </section>
    </>
  );
}
