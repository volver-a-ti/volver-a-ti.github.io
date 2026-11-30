"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { NECESIDADES, ACCIONES_NECESIDAD } from "@/lib/catalogo";
import type { Contenido } from "@/lib/datos";
import { FilaContenido } from "@/components/Tarjetas";
import { registrar } from "@/lib/eventos";
import { Icono } from "@/components/Icono";

const rangoDe = (a: string) => (a === "plus" ? 1 : a === "premium" ? 2 : 0);
const INVITACION: Record<string, (c: Contenido) => string> = {
  respiracion: (c) => `Empieza con una pausa de ${c.duracion_min ?? 3} minutos`,
  meditacion: (c) => `Empieza con ${c.duracion_min ?? 5} minutos para ti`,
  rutina: (c) => `Empieza moviéndote ${c.duracion_min ?? 10} minutos`,
  audio: () => "Empieza escuchando esto",
};

/**
 * «Lo que necesito hoy»: elige una necesidad y recibe UNA acción destacada; el resto queda en «Ver otras opciones».
 * `compacto` = versión para la pantalla Hoy (opciones en fila, sin el mensaje largo).
 */
export function Necesito({ contenidos, nivel, compacto, inicial, prioridad }: { contenidos: Contenido[]; nivel: number; compacto?: boolean; inicial?: string; prioridad?: string[] }) {
  const [todas, setTodas] = useState(false);
  const [sel, setSel] = useState<string | null>(inicial ?? null);
  const [mas, setMas] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const n = NECESIDADES.find((x) => x.clave === sel);
  const recos = sel ? contenidos.filter((c) => c.etiquetas.includes(`necesito:${sel}`)) : [];
  // Destacada: la más corta que pueda abrir; si no hay ninguna abierta, la más corta
  const abiertas = recos.filter((c) => rangoDe(c.acceso) <= nivel).sort((a, b) => (a.duracion_min ?? 99) - (b.duracion_min ?? 99));
  const destacada = abiertas[0] ?? null;
  const acciones = n ? ACCIONES_NECESIDAD[n.clave] ?? [] : [];
  const otras = recos.filter((c) => c !== destacada).sort((a, b) => Number(rangoDe(a.acceso) > nivel) - Number(rangoDe(b.acceso) > nivel));

  const primera = useRef(true);
  useEffect(() => { if (primera.current && inicial) { primera.current = false; return; } primera.current = false; if (sel) ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [sel, inicial]);

  return (
    <div className="pila">
      <div className={compacto ? "opciones" : "pila"}>
        {NECESIDADES.filter((x) => todas || !prioridad || prioridad.includes(x.clave) || x.clave === sel).map((x) => (
          <button key={x.clave} className="opcion" aria-pressed={sel === x.clave}
            style={compacto ? { padding: "8px 14px", fontSize: ".85rem" } : { textAlign: "left", borderRadius: 16, padding: "14px 16px" }}
            onClick={() => { setSel(sel === x.clave ? null : x.clave); setMas(false); registrar("necesito_hoy", { necesidad: x.clave }); }}>
            {compacto ? x.texto.replace("Necesito ", "").replace(/^./, (l) => l.toUpperCase()) : x.texto}
          </button>
        ))}
        {prioridad && !todas && <button className="opcion" style={{ padding: "8px 14px", fontSize: ".85rem", borderStyle: "dashed" }} onClick={() => setTodas(true)}>Más opciones</button>}
      </div>
      {n && (
        <section ref={ref} className="pila aparece" aria-live="polite" style={{ scrollMarginBottom: 110 }}>
          {!compacto && <p className="cita">{n.mensaje}</p>}
          {destacada ? (
            <Link href={`/contenido/${destacada.id}`} className={compacto ? "tarjeta enlace sugerencia" : "tarjeta destacada enlace"}>
              <p className="antetitulo">Para ti, ahora</p>
              <h2>{(INVITACION[destacada.tipo] ?? (() => "Empieza por aquí"))(destacada)}</h2>
              <div className="fila entre"><span className="tenue">{destacada.titulo}</span><span className={compacto ? "boton s" : "boton claro s"}>Empezar <Icono n="flecha" t={14} /></span></div>
            </Link>
          ) : acciones[0] ? (
            <Link href={acciones[0].href} className={compacto ? "tarjeta enlace sugerencia" : "tarjeta destacada enlace"}>
              <p className="antetitulo">Para ti, ahora</p><h2>{acciones[0].texto}</h2>
              <span className={compacto ? "boton s" : "boton claro s"} style={{ alignSelf: "flex-start" }}>Empezar <Icono n="flecha" t={14} /></span>
            </Link>
          ) : null}
          {(otras.length > 0 || acciones.length > (destacada ? 0 : 1)) && (
            !mas ? <button className="enlace-texto" style={{ alignSelf: "flex-start" }} onClick={() => setMas(true)}>Ver otras opciones</button> : (
              <div className="tarjeta aparece" style={{ paddingTop: 6, paddingBottom: 6 }}>
                {acciones.slice(destacada ? 0 : 1).map((a) => <Link key={a.href} href={a.href} className="item"><span className="icono-redondo"><Icono n="pluma" /></span><span className="crece">{a.texto}</span><Icono n="flecha" t={16} /></Link>)}
                {otras.map((c) => <FilaContenido key={c.id} c={c} nivel={nivel} />)}
              </div>
            )
          )}
          {!compacto && <p className="mini">Si lo que sientes es muy intenso, dura mucho tiempo o temes por tu seguridad, busca apoyo profesional o llama al número de emergencias de tu país. Esta app no sustituye la atención profesional.</p>}
        </section>
      )}
    </div>
  );
}
