import Link from "next/link";
import { sesion, hoyLocal } from "@/lib/datos";
import { RegistroSueno } from "./RegistroSueno";

export const metadata = { title: "Diario de sueño" };
const horas = (a?: string | null, l?: string | null) => {
  if (!a || !l) return null;
  const [ha, ma] = a.split(":").map(Number), [hl, ml] = l.split(":").map(Number);
  let m = hl * 60 + ml - (ha * 60 + ma); if (m <= 0) m += 1440;
  return m / 60;
};

export default async function Sueno() {
  const { sb } = await sesion();
  const hoy = await hoyLocal();
  const desde = new Date(Date.parse(hoy + "T00:00:00Z") - 29 * 864e5).toISOString().slice(0, 10);
  const { data } = await sb.from("sueno").select("fecha,acostarse,levantarse,despertares,calidad,nota").gte("fecha", desde).order("fecha");
  const noches = data ?? [];
  const deHoy = noches.find((n) => n.fecha === hoy) ?? null;
  const ult7 = noches.filter((n) => n.fecha > new Date(Date.parse(hoy + "T00:00:00Z") - 7 * 864e5).toISOString().slice(0, 10));
  const media = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const h7 = media(ult7.map((n) => horas(n.acostarse, n.levantarse))), c7 = media(ult7.map((n) => n.calidad)), c30 = media(noches.map((n) => n.calidad));

  return (
    <>
      <Link href="/bienestar/descansa" className="mini">← Descansa</Link>
      <header className="pila"><p className="antetitulo">Diario de sueño</p><h1>¿Cómo dormiste?</h1><p className="tenue">Registrarlo te ayuda a ver patrones. Es tu percepción, no una medición médica.</p></header>
      <RegistroSueno hoy={hoy} previo={deHoy} />
      <section className="tarjeta">
        <h3>Tendencias</h3>
        <div className="kpis">
          <div className="kpi"><strong>{h7 ? h7.toFixed(1) : "–"}</strong><span className="mini">horas en cama · 7 días</span></div>
          <div className="kpi"><strong>{c7 ? c7.toFixed(1) : "–"}</strong><span className="mini">calidad media · 7 días</span></div>
          <div className="kpi"><strong>{c30 ? c30.toFixed(1) : "–"}</strong><span className="mini">calidad media · 30 días</span></div>
        </div>
        {noches.length > 0 && <div className="barras" aria-label="Calidad percibida por noche, 30 días">{noches.map((n) => <span key={n.fecha} title={`${n.fecha}: ${n.calidad ?? "–"}/5`} style={{ height: `${(n.calidad ?? 0) * 20}%` }} />)}</div>}
        <p className="mini">Si notas dificultades persistentes para dormir, ronquidos fuertes, pausas al respirar o mucho cansancio durante el día, consulta con un profesional de la salud.</p>
      </section>
    </>
  );
}
