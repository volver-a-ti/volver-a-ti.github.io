"use client";
import { useState } from "react";
import Link from "next/link";

const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
const sing = (t: string) => t.replace(/(es|s)$/, "");

/** ¿Qué puedo cocinar hoy? Compara lo que tiene en casa con los ingredientes clave de cada receta. */
export function QuePuedoCocinar({ recetas }: { recetas: { id: string; titulo: string; etiquetas: string[] }[] }) {
  const [texto, setTexto] = useState("");
  const tengo = texto.split(/[,\n]/).map((x) => sing(norm(x))).filter((x) => x.length > 2);
  const res = tengo.length ? recetas.map((r) => {
    const claves = r.etiquetas.map((e) => sing(norm(e)));
    const coinciden = tengo.filter((t) => claves.some((c) => c.includes(t) || t.includes(c)) || norm(r.titulo).includes(t));
    return { r, n: coinciden.length };
  }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n) : [];
  return (
    <section className="tarjeta suave">
      <h3>¿Qué puedo cocinar hoy?</h3>
      <label>Escribe lo que tienes en casa, separado por comas<input type="search" placeholder="huevo, calabacín, cebolla" value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
      {tengo.length > 0 && (res.length
        ? res.slice(0, 5).map(({ r, n }) => <Link key={r.id} href={`/contenido/${r.id}`} className="item"><span className="crece">{r.titulo}</span><span className="mini">{n} {n === 1 ? "coincidencia" : "coincidencias"}</span></Link>)
        : <p className="tenue">No encontramos recetas con esos ingredientes todavía.</p>)}
    </section>
  );
}
