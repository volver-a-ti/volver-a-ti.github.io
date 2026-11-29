"use client";
import { useMemo, useState } from "react";
import type { Contenido } from "@/lib/datos";
import { FilaContenido } from "@/components/Tarjetas";

const DURACIONES: [string, (m: number) => boolean][] = [["Hasta 5 min", (m) => m <= 5], ["Hasta 10 min", (m) => m <= 10], ["Hasta 20 min", (m) => m <= 20], ["Más de 20", (m) => m > 20]];
const RECETA = [["rapida", "Rápidas"], ["economica", "Económicas"], ["familiar", "Para toda la familia"], ["vegetariana", "Vegetarianas"]];
const NIVEL = [["nivel:principiante", "Principiante"], ["nivel:intermedio", "Intermedio"]];

export function ListaContenidos({ lista, nivel, favoritos, seccion }: { lista: Contenido[]; nivel: number; favoritos: string[]; seccion: string }) {
  const [cat, setCat] = useState<string | null>(null);
  const [dur, setDur] = useState<number | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [sinAlergeno, setSinAlergeno] = useState("");
  const [soloMias, setSoloMias] = useState(false);
  const [soloFav, setSoloFav] = useState(false);
  const [abiertos, setAbiertos] = useState(false);
  const categorias = useMemo(() => [...new Set(lista.map((c) => c.categoria).filter(Boolean))], [lista]);
  const extra = seccion === "nutre" ? RECETA : seccion === "muevete" ? NIVEL : [];

  const visibles = lista.filter((c) =>
    (!cat || c.categoria === cat) && (dur === null || DURACIONES[dur][1](c.duracion_min ?? 0)) && tags.every((t) => c.etiquetas.includes(t)) &&
    (!soloMias || (c.acceso === "plus" ? 1 : c.acceso === "premium" ? 2 : 0) <= nivel) && (!soloFav || favoritos.includes(c.id)) &&
    (!sinAlergeno || !c.etiquetas.some((e) => e.includes(sinAlergeno.toLowerCase().trim()))));

  const Chip = ({ on, set, children }: { on: boolean; set: () => void; children: React.ReactNode }) =>
    <button className="opcion" style={{ padding: "6px 12px", fontSize: ".8rem" }} aria-pressed={on} onClick={set}>{children}</button>;

  return (
    <section className="pila">
      <div className="fila entre">
        <span className="mini">{visibles.length} {visibles.length === 1 ? "práctica" : "prácticas"}</span>
        <button className="boton sutil s" aria-expanded={abiertos} onClick={() => setAbiertos(!abiertos)}>Filtrar{((cat ? 1 : 0) + (dur !== null ? 1 : 0) + tags.length + (soloMias ? 1 : 0) + (soloFav ? 1 : 0)) > 0 ? ` (${(cat ? 1 : 0) + (dur !== null ? 1 : 0) + tags.length + (soloMias ? 1 : 0) + (soloFav ? 1 : 0)})` : ""}</button>
      </div>
      {abiertos && (
        <div className="tarjeta suave pila aparece">
          {categorias.length > 1 && <><span className="mini">Tema</span>
          <div className="opciones" role="group" aria-label="Tema">{categorias.map((c) => <Chip key={c} on={cat === c} set={() => setCat(cat === c ? null : c)}>{c}</Chip>)}</div></>}
          <span className="mini">Duración</span>
          <div className="opciones">{DURACIONES.map(([t], i) => <Chip key={t} on={dur === i} set={() => setDur(dur === i ? null : i)}>{t}</Chip>)}</div>
          <span className="mini">Mostrar</span>
          <div className="opciones">
            {extra.map(([k, t]) => <Chip key={k} on={tags.includes(k)} set={() => setTags(tags.includes(k) ? tags.filter((x) => x !== k) : [...tags, k])}>{t}</Chip>)}
            <Chip on={soloMias} set={() => setSoloMias(!soloMias)}>Disponibles para mí</Chip>
            <Chip on={soloFav} set={() => setSoloFav(!soloFav)}>Favoritos</Chip>
          </div>
          {((cat ? 1 : 0) + (dur !== null ? 1 : 0) + tags.length + (soloMias ? 1 : 0) + (soloFav ? 1 : 0)) > 0 && <button className="enlace-texto mini" style={{ alignSelf: "flex-start" }} onClick={() => { setCat(null); setDur(null); setTags([]); setSoloMias(false); setSoloFav(false); }}>Quitar filtros</button>}
        </div>
      )}
      {seccion === "nutre" && <label>Evitar un ingrediente (por ejemplo: huevo)<input type="search" value={sinAlergeno} onChange={(e) => setSinAlergeno(e.target.value)} /></label>}
      <div className="tarjeta" style={{ paddingTop: 6, paddingBottom: 6 }}>
        {visibles.length ? visibles.map((c) => <FilaContenido key={c.id} c={c} nivel={nivel} />) : <p className="vacio">No hay contenidos con estos filtros.</p>}
      </div>
      {seccion === "nutre" && <p className="mini">Los alérgenos se indican en cada receta. Revisa siempre los ingredientes si tienes alergias o intolerancias.</p>}
    </section>
  );
}
