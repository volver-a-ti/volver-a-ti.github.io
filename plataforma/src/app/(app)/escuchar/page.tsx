import Link from "next/link";
import { contenidos, nivelActual, rango } from "@/lib/datos";
import { FilaContenido } from "@/components/Tarjetas";
import { Fondo } from "@/components/Ilustracion";
import { Icono } from "@/components/Icono";

export const metadata = { title: "Escuchar" };
const TIPOS = new Set(["meditacion", "audio", "sonido", "podcast", "respiracion"]);
const GRUPOS: [string, (e: string[], tipo: string) => boolean][] = [
  ["Para empezar el día", (e) => e.includes("manana")],
  ["Para dormir", (e) => e.includes("noche") || e.includes("sueno")],
  ["Para momentos de estrés", (e) => e.includes("estres") || e.includes("necesito:dejar-de-pensar")],
  ["Para quererte más", (e) => e.includes("amor-propio") || e.includes("necesito:escuchada") || e.includes("ruptura")],
  ["Podcast Hablemos de lo Humano", (_e, tipo) => tipo === "podcast"],
];

/** Todo lo que se escucha (meditaciones, audios, respiraciones y podcast), agrupado por momento. */
export default async function Escuchar() {
  const [todos, nivel] = await Promise.all([contenidos(), nivelActual()]);
  const audios = todos.filter((c) => TIPOS.has(c.tipo));
  const usados = new Set<string>();
  const grupos = GRUPOS.map(([t, f]) => {
    const l = audios.filter((c) => f(c.etiquetas, c.tipo) && !usados.has(c.id));
    l.forEach((c) => usados.add(c.id));
    return [t, l] as const;
  }).filter(([, l]) => l.length);
  const resto = audios.filter((c) => !usados.has(c.id));
  return (
    <>
      <header className="portada aparece" style={{ minHeight: 280, marginTop: 8 }}>
        <Fondo foto="/fotos/te-limon-libro.jpg" clave="escuchar" posicion="50% 50%" />
        <p className="antetitulo">Escuchar</p>
        <h1>Cierra los ojos. <em>Solo escucha.</em></h1>
      </header>
      {grupos.map(([t, l]) => (
        <section key={t} className="pila">
          <div className="seccion-titulo"><h2>{t}</h2></div>
          <div className="tarjeta" style={{ paddingTop: 6, paddingBottom: 6 }}>{l.map((c) => <FilaContenido key={c.id} c={c} nivel={rango(nivel)} imagen />)}</div>
        </section>
      ))}
      {resto.length > 0 && <section className="pila"><div className="seccion-titulo"><h2>Más para escuchar</h2></div>
        <div className="tarjeta" style={{ paddingTop: 6, paddingBottom: 6 }}>{resto.map((c) => <FilaContenido key={c.id} c={c} nivel={rango(nivel)} imagen />)}</div></section>}
      <Link href="https://www.youtube.com/@Dr.AdamArevalo" target="_blank" className="tarjeta suave enlace fila"><span className="icono-redondo"><Icono n="play" /></span><span className="crece"><strong>Más en YouTube</strong><br /><span className="mini">Vídeos y episodios del Dr. Adam</span></span><Icono n="flecha" t={16} /></Link>
    </>
  );
}
