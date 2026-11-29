import Link from "next/link";
import { Icono } from "@/components/Icono";
import { SECCIONES } from "@/lib/secciones";

export const metadata = { title: "Bienestar" };

export default function Bienestar() {
  return (
    <>
      <header className="pila"><p className="antetitulo">Bienestar</p><h1>Herramientas para cuidarte</h1><p className="tenue">Recursos para tu cuerpo, tu mente y tus emociones.</p></header>
      <Link href="/bienestar/necesito" className="tarjeta vino enlace">
        <p className="antetitulo">Lo que necesito hoy</p>
        <h3>¿Qué necesitas en este momento?</h3>
        <p className="tenue">Elige cómo estás y te acompañamos con lo más adecuado.</p>
      </Link>
      <div className="pila">
        {Object.entries(SECCIONES).map(([k, s]) => (
          <Link key={k} href={`/bienestar/${k}`} className="tarjeta enlace fila">
            <span className="icono-redondo"><Icono n={s.icono} /></span>
            <span className="crece"><strong style={{ fontFamily: "var(--display)", fontSize: "1.3rem" }}>{s.titulo}</strong><br /><span className="tenue">{s.texto}</span></span>
            <Icono n="flecha" t={16} />
          </Link>
        ))}
      </div>
    </>
  );
}
