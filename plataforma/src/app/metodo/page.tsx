import Link from "next/link";
import { Marca } from "@/components/Icono";
import { Fondo } from "@/components/Ilustracion";
import { supabaseServidor } from "@/lib/supabase/server";
import { AGENDA } from "@/lib/contacto";

export const metadata = { title: "Método Volver a Ti", description: "El acompañamiento privado del Dr. Adam Arévalo. Solicita una entrevista." };

// Página pública: presenta el Método y lleva a la agenda del Dr. Adam.
export default async function Metodo() {
  const sb = await supabaseServidor();
  const { data: { user } } = await sb.auth.getUser();
  return (
    <main className="app" style={{ paddingBottom: 48 }}>
      <header className="cabecera"><Link href={user ? "/hoy" : "/"} style={{ textDecoration: "none" }}><Marca /></Link>{!user && <Link className="boton linea s" href="/entrar">Entrar</Link>}</header>
      <header className="portada con-foto metodo aparece" style={{ minHeight: 420 }}>
        <Fondo foto="/fotos/escritura-pluma.jpg" clave="metodo" posicion="60% 50%" />
        <p className="antetitulo">Acompañamiento privado</p>
        <h1>Método <em>Volver a Ti</em></h1>
        <p>Sesiones personalizadas con el Dr. Adam Arévalo, un plan hecho para ti y seguimiento entre sesiones.</p>
      </header>
      <section className="tarjeta pila">
        <h3>Cómo funciona</h3>
        <p className="tenue">1. Eliges día y hora en la agenda del Dr. Adam.</p>
        <p className="tenue">2. Tienes tu primera sesión y preparáis juntos tu plan.</p>
        <p className="tenue">3. Entre sesiones, te acompaña desde tu espacio privado del Método. Las plazas son limitadas.</p>
        <a className="boton" style={{ alignSelf: "flex-start" }} href={AGENDA} target="_blank" rel="noopener">Agendar una sesión</a>
      </section>
      <p className="aviso">El Método es un acompañamiento de bienestar. No sustituye la atención médica, psicológica ni psiquiátrica.</p>
    </main>
  );
}
