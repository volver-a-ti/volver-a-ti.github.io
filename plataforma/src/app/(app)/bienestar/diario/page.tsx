import Link from "next/link";
import { sesion } from "@/lib/datos";
import { TIPOS_DIARIO } from "@/lib/catalogo";

export const metadata = { title: "Mi diario" };
export default async function Diario() {
  const { sb } = await sesion();
  const { data } = await sb.from("diario").select("id,tipo,titulo,texto,fecha,emocion").order("fecha", { ascending: false }).order("creado", { ascending: false }).limit(100);
  return (
    <>
      <Link href="/bienestar/interior" className="mini">← Mi interior</Link>
      <header className="pila"><p className="antetitulo">Mi diario</p><h1>Un lugar solo para ti</h1>
        <p className="tenue">Lo que escribes aquí es privado: ni el Dr. Adam ni el equipo pueden leerlo.</p></header>
      <div className="opciones">{Object.entries(TIPOS_DIARIO).map(([k, t]) => <Link key={k} className="opcion" style={{ textDecoration: "none" }} href={`/bienestar/diario/nuevo?tipo=${k}`}>+ {t.nombre}</Link>)}</div>
      <section className="tarjeta" style={{ paddingTop: 6, paddingBottom: 6 }}>
        {data?.length ? data.map((e) => (
          <Link key={e.id} href={`/bienestar/diario/${e.id}`} className="item">
            <span className="crece"><span className="mini">{new Date(e.fecha + "T12:00:00").toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })} · {TIPOS_DIARIO[e.tipo]?.nombre}</span><br />
              <strong>{e.titulo || e.texto.slice(0, 60) || "Sin título"}</strong></span>
          </Link>
        )) : <p className="vacio">Aún no has escrito nada. Empieza cuando quieras, aunque sea una línea.</p>}
      </section>
    </>
  );
}
