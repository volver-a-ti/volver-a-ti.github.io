import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServidor } from "@/lib/supabase/server";
import { Icono, Loto } from "@/components/Icono";
import { Ilustracion, TONO_SECCION, Fondo, FOTO_SECCION } from "@/components/Ilustracion";
import { Redes } from "@/components/Contacto";
import { AGENDA } from "@/lib/contacto";

const SECCIONES: [string, string, string][] = [
  ["descansa", "Descansa", "Rutinas y audios para dormir mejor"], ["respira", "Respira", "Meditación y respiración"],
  ["nutre", "Nutre", "Recetas sencillas, sin culpa"], ["muevete", "Muévete", "Ejercicio en casa, a tu ritmo"],
  ["interior", "Mi interior", "Tu diario privado"], ["retos", "Retos", "Programas guiados día a día"],
];

export default async function Inicio() {
  const sb = await supabaseServidor();
  const { data: { user } } = await sb.auth.getUser();
  if (user) redirect("/hoy");
  const { data: plus } = await sb.from("planes").select("precio_mensual_cents").eq("id", "plus").maybeSingle();
  return (
    <main className="app" style={{ paddingBottom: 48 }}>
      <header className="portada-hoy con-foto" style={{ paddingBottom: 64 }}>
        <Fondo foto="/fotos/reconectar-montana.jpg" clave="bienvenida" posicion="50% 60%" />
        <div className="cabecera" style={{ position: "absolute", top: "calc(env(safe-area-inset-top) + 12px)", left: 18, right: 18 }}>
          <span className="marca" style={{ color: "#fff" }}><Loto t={24} />VOLVER A TI</span>
          <Link className="boton claro s" href="/entrar">Entrar</Link>
        </div>
        <span className="mini">Bienestar integral</span>
        <h1 style={{ fontSize: "2.5rem" }}>Una app para volver a ti, <em>cuidarte y elegirte</em> cada día.</h1>
      </header>

      <section className="voz solapa aparece">
        <div className="quien">
          <img className="avatar" src="/dr-adam.jpg" alt="Dr. Adam Arévalo" />
          <div className="crece"><p className="antetitulo">Una invitación</p><p className="mini">Dr. Adam Arévalo · médico y divulgador</p></div>
        </div>
        <p className="cita">«Volver a ti no significa convertirte en otra persona. Significa reencontrarte con quien has dejado de escuchar.»</p>
        <span className="firma">Adam Arévalo</span>
      </section>

      <div className="pila" style={{ gap: 10 }}>
        <Link className="boton ancho" href="/probar" style={{ padding: "16px 22px" }}>Haz una pausa de 1 minuto</Link>
        <Link className="boton linea ancho" href="/registro">Crear mi cuenta gratis</Link>
        <p className="mini" style={{ textAlign: "center" }}>Pruébalo ahora, sin registrarte · Gratis para empezar{plus?.precio_mensual_cents ? ` · Plus desde $${(plus.precio_mensual_cents / 100).toFixed(2)} USD al mes` : ""}</p>
      </div>

      <div className="rejilla">
        {SECCIONES.map(([k, t, d]) => (
          <Link key={k} href={k === "respira" ? "/probar" : "/registro"} className="cubierta media" aria-label={`${t}: ${d}`}>
            <Fondo foto={FOTO_SECCION[k] ?? (k === "retos" ? "/fotos/eligiendote-horizonte.jpg" : undefined)} clave={`seccion-${k}`} tono={TONO_SECCION[k]} luna={k === "descansa"} />
            <span className="t">{t}</span><span className="mini">{k === "respira" ? "Pruébalo ahora, sin registro" : d}</span>
          </Link>
        ))}
      </div>
      <section className="portada con-foto metodo aparece">
        <Fondo foto="/fotos/tiempo-manta.jpg" clave="metodo" posicion="50% 50%" />
        <p className="antetitulo">Para ir más hondo</p>
        <h2>Método <em>Volver a Ti</em></h2>
        <p>El acompañamiento privado del Dr. Adam Arévalo: sesiones personalizadas, un plan hecho para ti y seguimiento entre sesiones.</p>
        <p className="mini">Plazas limitadas</p>
        <a className="boton claro" href={AGENDA} target="_blank" rel="noopener">Agendar una sesión</a>
      </section>
      <Redes />
      <p className="aviso">Volver a Ti es una herramienta de bienestar y educación. No sustituye la atención médica, psicológica ni psiquiátrica, ni realiza diagnósticos.</p>
      <p className="mini" style={{ textAlign: "center" }}><Link href="/legal/privacidad">Privacidad</Link> · <Link href="/legal/terminos">Términos</Link></p>
    </main>
  );
}
