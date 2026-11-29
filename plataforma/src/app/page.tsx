import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseServidor } from "@/lib/supabase/server";
import { Icono, Marca } from "@/components/Icono";

export default async function Inicio() {
  const sb = await supabaseServidor();
  const { data: { user } } = await sb.auth.getUser();
  if (user) redirect("/hoy");
  return (
    <main className="app" style={{ paddingBottom: 40 }}>
      <header className="cabecera"><Marca /><Link className="boton linea s" href="/entrar">Entrar</Link></header>
      <section className="portada aparece" style={{ minHeight: 320 }}>
        <p className="antetitulo" style={{ color: "var(--oro-suave)" }}>Bienestar femenino integral · Dr. Adam Arévalo</p>
        <h1 style={{ fontSize: "2.6rem" }}>Una app para volver a ti, cuidarte, entenderte y elegirte cada día.</h1>
        <p className="tenue">Volver a ti no significa convertirte en otra mujer. Significa reencontrarte con la mujer que has dejado de escuchar.</p>
        <div className="fila"><Link className="boton claro" href="/registro">Empezar gratis</Link></div>
      </section>
      <section className="rejilla">
        {[["luna", "Descansa", "Rutinas y audios para dormir mejor"], ["aire", "Respira", "Meditación y respiración"], ["plato", "Nutre", "Recetas sencillas, sin culpa"],
          ["pesa", "Muévete", "Ejercicio en casa, a tu ritmo"], ["pluma", "Mi interior", "Tu diario privado"], ["trofeo", "Retos", "Programas guiados día a día"]].map(([i, t, d]) => (
          <div key={t} className="tarjeta suave"><span style={{ color: "var(--acento)" }}><Icono n={i} /></span><h3>{t}</h3><p className="tenue">{d}</p></div>
        ))}
      </section>
      <p className="aviso">Volver a Ti es una herramienta de bienestar y educación. No sustituye la atención médica, psicológica ni psiquiátrica, ni realiza diagnósticos.</p>
      <p className="mini" style={{ textAlign: "center" }}><Link href="/legal/privacidad">Privacidad</Link> · <Link href="/legal/terminos">Términos</Link></p>
    </main>
  );
}
