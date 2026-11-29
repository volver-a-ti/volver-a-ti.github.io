import Link from "next/link";
import { SECCIONES } from "@/lib/secciones";
import { Fondo, TONO_SECCION, FOTO_SECCION } from "@/components/Ilustracion";

export const metadata = { title: "Bienestar" };

export default function Bienestar() {
  return (
    <>
      <header className="pila" style={{ paddingTop: 18 }}>
        <p className="antetitulo">Bienestar</p>
        <h1>Herramientas para <em>cuidarte</em></h1>
        <hr className="filete" />
      </header>
      <Link href="/bienestar/necesito" className="tarjeta destacada enlace">
        <p className="antetitulo">Lo que necesito hoy</p>
        <h2>¿Qué necesitas en este momento?</h2>
        <p className="tenue">Dinos cómo estás y te acompañamos con lo más adecuado.</p>
      </Link>
      <div className="rejilla">
        {Object.entries(SECCIONES).map(([k, s]) => (
          <Link key={k} href={`/bienestar/${k}`} className="cubierta media">
            <Fondo foto={FOTO_SECCION[k]} clave={`seccion-${k}`} tono={TONO_SECCION[k]} luna={k === "descansa"} />
            <span className="t">{s.titulo}</span>
            <span className="mini">{s.texto}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
