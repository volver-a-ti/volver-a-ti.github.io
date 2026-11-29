"use client";
import { useState } from "react";
import Link from "next/link";
import { NECESIDADES, ACCIONES_NECESIDAD } from "@/lib/catalogo";
import type { Contenido } from "@/lib/datos";
import { FilaContenido } from "@/components/Tarjetas";
import { registrar } from "@/lib/eventos";
import { Icono } from "@/components/Icono";

export function Necesito({ contenidos, nivel }: { contenidos: Contenido[]; nivel: number }) {
  const [sel, setSel] = useState<string | null>(null);
  const n = NECESIDADES.find((x) => x.clave === sel);
  const recos = sel ? contenidos.filter((c) => c.etiquetas.includes(`necesito:${sel}`))
    .sort((a, b) => Number((a.acceso === "gratis" ? 0 : a.acceso === "plus" ? 1 : 2) > nivel) - Number((b.acceso === "gratis" ? 0 : b.acceso === "plus" ? 1 : 2) > nivel)) : [];
  return (
    <div className="pila">
      <div className="pila">
        {NECESIDADES.map((x) => (
          <button key={x.clave} className="opcion" style={{ textAlign: "left", borderRadius: 16, padding: "14px 16px" }} aria-pressed={sel === x.clave}
            onClick={() => { setSel(x.clave); registrar("necesito_hoy", { necesidad: x.clave }); }}>{x.texto}</button>
        ))}
      </div>
      {n && (
        <section className="pila aparece" aria-live="polite">
          <div className="tarjeta destacada"><p className="cita">{n.mensaje}</p></div>
          <div className="tarjeta" style={{ paddingTop: 6, paddingBottom: 6 }}>
            {(ACCIONES_NECESIDAD[n.clave] ?? []).map((a) => <Link key={a.href} href={a.href} className="item"><span className="icono-redondo"><Icono n="pluma" /></span><span className="crece">{a.texto}</span><Icono n="flecha" t={16} /></Link>)}
            {recos.map((c) => <FilaContenido key={c.id} c={c} nivel={nivel} />)}
          </div>
          <p className="mini">Si lo que sientes es muy intenso, dura mucho tiempo o temes por tu seguridad, busca apoyo profesional o llama al número de emergencias de tu país. Esta app no sustituye la atención profesional.</p>
        </section>
      )}
    </div>
  );
}
