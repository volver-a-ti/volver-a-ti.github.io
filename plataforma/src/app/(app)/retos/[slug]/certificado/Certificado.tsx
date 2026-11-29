"use client";
import { Ilustracion } from "@/components/Ilustracion";
import { useState } from "react";
import Link from "next/link";
import { registrar } from "@/lib/eventos";
import { Icono } from "@/components/Icono";

// Certificado compartible. Solo muestra el nombre si ella lo elige. Nunca incluye respuestas, emociones ni datos de salud.
export function Certificado({ nombre, reto, subtitulo, fecha, slug }: { nombre: string; reto: string; subtitulo: string; fecha: string; slug: string }) {
  const [conNombre, setConNombre] = useState(false);
  const f = new Date(fecha).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" });
  async function compartir() {
    registrar("compartir_logro", { reto: slug, con_nombre: conNombre });
    const url = `${location.origin}/r/${slug}`;
    const texto = `Completé «${reto}» en Volver a Ti. Elegirme también se practica.`;
    if (navigator.share) await navigator.share({ title: "Volver a Ti", text: texto, url }).catch(() => {});
    else { await navigator.clipboard.writeText(`${texto} ${url}`); alert("Enlace copiado"); }
  }
  return (
    <div className="pila">
      <Link href={`/retos/${slug}`} className="mini">← {reto}</Link>
      <section className="portada aparece" style={{ minHeight: 380, alignItems: "center", textAlign: "center", justifyContent: "center", border: "1px solid var(--champan)" }}>
        <Ilustracion clave={`cert-${slug}`} tono="noche" />
        <span style={{ color: "var(--champan-suave)" }}><Icono n="loto" t={40} /></span>
        <p className="antetitulo" style={{ color: "var(--champan-suave)" }}>Certificado de participación</p>
        <h1 style={{ fontSize: "2rem" }}>{conNombre && nombre ? nombre : "Me elegí"}</h1>
        <p className="tenue">completó el reto</p>
        <h2 style={{ fontStyle: "italic" }}>{reto}{subtitulo ? ` · ${subtitulo}` : ""}</h2>
        <p className="tenue">{f}</p>
        <span className="firma" style={{ color: "var(--champan-suave)" }}>Adam Arévalo</span>
        <p className="mini" style={{ color: "rgba(255,255,255,.75)", letterSpacing: ".18em" }}>VOLVER A TI</p>
      </section>
      <label style={{ flexDirection: "row", alignItems: "center", gap: 10, fontWeight: 400 }}>
        <input type="checkbox" checked={conNombre} onChange={(e) => setConNombre(e.target.checked)} /> Mostrar mi nombre en el certificado
      </label>
      <p className="mini">El certificado no incluye tus respuestas, emociones ni ningún dato privado. Es un reconocimiento de participación, no una acreditación profesional.</p>
      <button className="boton ancho" onClick={compartir}><Icono n="compartir" t={18} />Compartir</button>
      <button className="boton linea ancho" onClick={() => window.print()}>Guardar o imprimir</button>
    </div>
  );
}
