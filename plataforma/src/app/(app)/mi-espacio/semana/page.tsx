import { sesion, hoyLocal, fechasActivas } from "@/lib/datos";
import { constancia } from "@/lib/plan";
import { Volver } from "@/components/Volver";
import { Fondo } from "@/components/Ilustracion";
import { CompartirSemana } from "./CompartirSemana";

export const metadata = { title: "Tu semana" };
const ANIMO = ["", "difícil", "baja", "regular", "buena", "muy buena"];

/** Resumen de los últimos 7 días. Solo lo ve ella; lo que se comparte no incluye emociones ni datos íntimos. */
export default async function Semana() {
  const { sb } = await sesion();
  const hoy = await hoyLocal();
  const desde = new Date(Date.parse(hoy + "T00:00:00Z") - 6 * 864e5).toISOString().slice(0, 10);
  const [activas, { data: ch }, { count: diario }, { data: dias }, { data: regs }, { data: hab }, { data: sueno }] = await Promise.all([
    fechasActivas(7), sb.from("checkins").select("animo,emociones").gte("fecha", desde),
    sb.from("diario").select("id", { count: "exact", head: true }).gte("fecha", desde),
    sb.from("progreso_dias").select("dia").gte("completado", desde).not("completado", "is", null),
    sb.from("habito_registros").select("habito_id,valor").gte("fecha", desde), sb.from("habitos").select("id,meta,nombre").eq("activo", true),
    sb.from("sueno").select("calidad").gte("fecha", desde),
  ]);
  const c = constancia(activas, hoy, 7);
  const cuenta = new Map<string, number>(); (ch ?? []).forEach((x) => x.emociones?.forEach((e: string) => cuenta.set(e, (cuenta.get(e) ?? 0) + 1)));
  const emocion = [...cuenta.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const animoMedio = ch?.length ? Math.round(ch.reduce((a, x) => a + x.animo, 0) / ch.length) : 0;
  const metas = new Map((hab ?? []).map((h) => [h.id, h.meta]));
  const gestos = (regs ?? []).filter((r) => r.valor >= (metas.get(r.habito_id) ?? 1)).length;
  const calidad = sueno?.length ? (sueno.reduce((a, x) => a + (x.calidad ?? 0), 0) / sueno.length).toFixed(1) : null;
  const filas: [string, string][] = [
    ["Días que te cuidaste", `${c.dias} de 7`],
    ...(animoMedio ? [["Tu ánimo, en general", ANIMO[animoMedio]] as [string, string]] : []),
    ...(emocion ? [["La emoción que más nombraste", emocion] as [string, string]] : []),
    ["Días de reto completados", String(dias?.length ?? 0)],
    ["Gestos de cuidado cumplidos", String(gestos)],
    ["Páginas de tu diario", String(diario ?? 0)],
    ...(calidad ? [["Calidad media de tu descanso", `${calidad} de 5`] as [string, string]] : []),
  ];
  return (
    <>
      <Volver alternativa="/mi-espacio" />
      <header className="portada aparece" style={{ minHeight: 260 }}>
        <Fondo foto="/fotos/respira-valle.jpg" clave="semana" posicion="50% 50%" />
        <p className="antetitulo">Tu semana</p>
        <h1>{c.dias === 0 ? <>Una semana <em>para empezar</em></> : c.dias >= 5 ? <>Una semana <em>de constancia</em></> : <>Cada día <em>que volviste</em> cuenta</>}</h1>
      </header>
      <section className="tarjeta">{filas.map(([k, v]) => <div key={k} className="item"><span className="crece tenue">{k}</span><strong>{v}</strong></div>)}</section>
      <p className="mini">Son observaciones sobre tus registros, no un diagnóstico. Solo tú ves este resumen.</p>
      {c.dias > 0 && <CompartirSemana dias={c.dias} />}
    </>
  );
}
