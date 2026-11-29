import { sesion } from "@/lib/supabase/server";

type M = {
  registradas: number; nuevas_7d: number; dau: number; mau: number; onboarding_completo: number; subs_por_plan: Record<string, number>; mrr_cents: number;
  cancelaciones_30d: number; nuevas_subs_30d: number; compras_30d_cents: number; conversion: number | null; retencion: Record<string, number>;
  retos_populares: { titulo: string; inscritas: number; completadas: number }[]; actividades: { nombre: string; veces: number }[];
  embudo: Record<string, number>;
};
const usd = (c: number) => new Intl.NumberFormat("es", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(c / 100);
const pct = (x: number | null | undefined) => (x === null || x === undefined ? "–" : `${(x * 100).toFixed(1)} %`);

export default async function Resumen() {
  const { sb } = await sesion();
  const { data, error } = await sb.rpc("metricas_resumen");
  if (error) return <p className="aviso">Las métricas solo están disponibles para administración.</p>;
  const m = data as M;
  const subs = Object.values(m.subs_por_plan).reduce((a, b) => a + b, 0);
  const kpi = (v: string | number, t: string) => <div className="tarjeta kpi"><strong>{v}</strong><span className="mini">{t}</span></div>;
  const etapas: [string, string][] = [["registro", "Registro"], ["bienvenida", "Bienvenida completa"], ["primer_reto", "Empezó un reto"], ["vio_planes", "Vio los planes"], ["suscrita", "Se suscribió"]];
  const maxEmb = Math.max(1, m.embudo.registro ?? 0);
  return (
    <>
      <h1>Resumen</h1>
      <p className="tenue">Cifras agregadas. El panel nunca muestra diarios, emociones ni respuestas individuales.</p>
      <div className="kpis">
        {kpi(m.registradas, "usuarias registradas (app)")}{kpi(m.nuevas_7d, "nuevas en 7 días")}{kpi(m.dau, "activas hoy")}{kpi(m.mau, "activas en 30 días")}
        {kpi(usd(m.mrr_cents), "ingresos recurrentes mensuales (MRR)")}{kpi(usd(m.mrr_cents * 12), "ingresos recurrentes anuales (ARR)")}
        {kpi(subs, "suscripciones activas")}{kpi(m.nuevas_subs_30d, "nuevas suscripciones · 30 días")}{kpi(m.cancelaciones_30d, "cancelaciones · 30 días")}
        {kpi(pct(m.conversion), "conversión gratis → pago")}{kpi(usd(m.compras_30d_cents), "programas vendidos · 30 días")}
        {kpi(subs ? usd((m.mrr_cents) / subs) : "–", "ingreso medio por suscriptora / mes")}
      </div>
      <section className="tarjeta">
        <h3>Retención</h3>
        <div className="kpis">{kpi(pct(m.retencion.d7), "a 7 días")}{kpi(pct(m.retencion.d30), "a 30 días")}{kpi(pct(m.retencion.d90), "a 90 días")}</div>
        <p className="mini">Porcentaje de usuarias que vuelven a usar la app N días o más después de registrarse (cohortes con antigüedad suficiente).</p>
      </section>
      <section className="tarjeta">
        <h3>Embudo · registradas en los últimos 30 días</h3>
        {etapas.map(([k, t]) => <div key={k} className="pila" style={{ gap: 2 }}><div className="fila entre"><span>{t}</span><span className="mini">{m.embudo[k] ?? 0}</span></div><div className="barra-progreso"><span style={{ width: `${((m.embudo[k] ?? 0) / maxEmb) * 100}%` }} /></div></div>)}
      </section>
      <div className="kpis" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))" }}>
        <section className="tarjeta"><h3>Retos más populares</h3><table className="tabla"><thead><tr><th>Reto</th><th>Inscritas</th><th>Completaron</th></tr></thead><tbody>{m.retos_populares.map((r) => <tr key={r.titulo}><td>{r.titulo}</td><td>{r.inscritas}</td><td>{r.completadas}</td></tr>)}</tbody></table></section>
        <section className="tarjeta"><h3>Actividades · 30 días</h3><table className="tabla"><tbody>{m.actividades.map((a) => <tr key={a.nombre}><td>{a.nombre}</td><td>{a.veces}</td></tr>)}</tbody></table></section>
      </div>
      <p className="aviso">Pendiente para Fase 2: coste de adquisición (requiere conectar gasto en publicidad), costes de infraestructura e IA, rentabilidad por producto y rendimiento de referidos. No se muestran cifras inventadas.</p>
    </>
  );
}
