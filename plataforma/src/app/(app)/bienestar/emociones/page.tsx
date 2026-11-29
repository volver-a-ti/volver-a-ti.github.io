import Link from "next/link";
import { sesion, hoyLocal } from "@/lib/datos";

export const metadata = { title: "Mis emociones" };
const COLOR = ["", "#8b5a5f", "#b08a7a", "#cdb69a", "#b9a05a", "#6e8a5a"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

export default async function Emociones() {
  const { sb } = await sesion();
  const hoy = await hoyLocal();
  const desde = new Date(Date.parse(hoy + "T00:00:00Z") - 29 * 864e5).toISOString().slice(0, 10);
  const { data } = await sb.from("checkins").select("fecha,animo,emociones").gte("fecha", desde).order("creado");
  const porDia = new Map<string, number>(); const cuenta = new Map<string, number>(); const semana = Array.from({ length: 7 }, () => [] as number[]);
  (data ?? []).forEach((c) => { porDia.set(c.fecha, c.animo); c.emociones?.forEach((e: string) => cuenta.set(e, (cuenta.get(e) ?? 0) + 1)); semana[new Date(c.fecha + "T12:00:00Z").getUTCDay()].push(c.animo); });
  const top = [...cuenta.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const medias = semana.map((v, i) => ({ d: DIAS[i], m: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null })).filter((x) => x.m !== null);
  const mejor = medias.sort((a, b) => b.m! - a.m!)[0];
  return (
    <>
      <Link href="/bienestar/interior" className="mini">← Mi interior</Link>
      <header className="pila"><p className="antetitulo">Mis emociones</p><h1>Tu calendario emocional</h1><p className="tenue">Últimos 30 días. Solo tú ves esto.</p></header>
      <section className="tarjeta">
        <div className="puntos">
          {Array.from({ length: 30 }, (_, i) => {
            const f = new Date(Date.parse(desde + "T00:00:00Z") + i * 864e5).toISOString().slice(0, 10);
            const a = porDia.get(f);
            return <span key={f} className="punto" title={f} style={a ? { background: COLOR[a], color: "#fff" } : undefined}>{Number(f.slice(8))}</span>;
          })}
        </div>
        <p className="mini">Más claro y verde: días que te sentiste mejor. Sin color: sin registro.</p>
      </section>
      <section className="tarjeta">
        <h3>Patrones</h3>
        {data?.length ? (<>
          {top.length > 0 && <p className="tenue">Las emociones que más nombraste: {top.map(([e, n]) => `${e} (${n})`).join(", ")}.</p>}
          {mejor && medias.length >= 3 && <p className="tenue">Los {mejor.d}s sueles sentirte mejor.</p>}
          <p className="mini">Son observaciones sobre tus registros, no un diagnóstico.</p>
        </>) : <p className="tenue">Registra cómo te sientes en Hoy para empezar a ver patrones.</p>}
      </section>
    </>
  );
}
