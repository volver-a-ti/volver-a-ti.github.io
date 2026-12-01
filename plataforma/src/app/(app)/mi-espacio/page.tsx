import Link from "next/link";
import { sesion, nivelActual, hoyLocal, fechasActivas } from "@/lib/datos";
import { constancia } from "@/lib/plan";
import { Icono } from "@/components/Icono";
import { Salir } from "./Salir";
import { BotonWhatsApp, Redes } from "@/components/Contacto";
import { Recordatorios } from "@/components/Recordatorios";

export const metadata = { title: "Mi espacio" };
export default async function MiEspacio() {
  const { sb, user } = await sesion();
  const [nivel, hoy, activas, { data: p }, { data: admin }, { data: equipo }] = await Promise.all([
    nivelActual(), hoyLocal(), fechasActivas(30), sb.from("perfiles").select("nombre,email,estado,origen").eq("id", user.id).maybeSingle(),
    sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle(), sb.from("equipo").select("rol").eq("user_id", user.id).maybeSingle(),
  ]);
  const { data: bien } = await sb.from("perfil_bienestar").select("hora_manana,hora_noche").eq("user_id", user.id).maybeSingle();
  const horas = `a las ${(bien?.hora_manana ?? "08:00").slice(0, 5)} y a las ${(bien?.hora_noche ?? "22:00").slice(0, 5)}`;
  const c = constancia(activas, hoy, 30);
  type Enlace = [string, string, string, string];
  const grupos: [string, Enlace[]][] = [
    ["Mi camino", [
      ["/mi-espacio/semana", "sol", "Tu semana", "Resumen de los últimos 7 días"],
      ["/mi-espacio/progreso", "estrella", "Mi progreso", "Constancia, hábitos y logros"],
      ["/mi-espacio/habitos", "check", "Mis hábitos", "Elige y personaliza tus hábitos"],
    ]],
    ["Contigo", [
      ["/mi-espacio/acompanamiento", "corazon", "Método Volver a Ti", "Acompañamiento privado con el Dr. Adam"],
      ["/comunidad", "comunidad", "Círculo Volver a Ti", "La comunidad, muy pronto"],
    ]],
    ["Mi cuenta", [
      ["/mi-espacio/membresia", "trofeo", "Membresía", nivel === "gratis" ? "Volver a Ti Gratis" : `Volver a Ti ${nivel === "plus" || nivel === "premium" ? "Plus" : "Premium"}`],
      ["/mi-espacio/perfil", "persona", "Mi información", "Tus respuestas de bienvenida"],
      ["/mi-espacio/cuenta", "sol", "Cuenta y apariencia", "Contraseña, modo claro u oscuro"],
      ["/mi-espacio/privacidad", "candado", "Privacidad y datos", "Descargar o eliminar tus datos"],
    ]],
  ];
  return (
    <>
      <header className="pila"><p className="antetitulo">Mi espacio</p><h1>{p?.nombre || "Hola"}</h1></header>
      <section className="tarjeta destacada">
        <p className="antetitulo">Tu constancia · 30 días</p>
        {c.dias === 0 ? (<>
          <p className="cita">Tu camino empieza hoy.</p>
          <p className="tenue">Haz tu primera práctica y aquí verás tu avance.</p>
          <Link className="boton claro s" style={{ alignSelf: "flex-start" }} href="/hoy">Ir a mi primera práctica</Link>
        </>) : (<>
          <p className="cita">Te cuidaste {c.dias} {c.dias === 1 ? "día" : "días"} este mes.</p>
          <p className="tenue">Cada día que vuelves cuenta. No hay rachas que perder.</p>
        </>)}
      </section>
      <Recordatorios horas={horas} />
      {grupos.map(([titulo, lista]) => (
        <section key={titulo} className="pila" style={{ gap: 8 }}>
          <p className="antetitulo">{titulo}</p>
          <nav className="tarjeta" style={{ paddingTop: 6, paddingBottom: 6 }}>
            {lista.map(([h, i, t, d]) => <Link key={h} href={h} className="item"><span className="icono-redondo"><Icono n={i} /></span><span className="crece"><strong>{t}</strong><br /><span className="mini">{d}</span></span><Icono n="flecha" t={16} /></Link>)}
          </nav>
        </section>
      ))}
      {(admin || equipo) && <Link href="/admin" className="tarjeta suave enlace fila"><span className="icono-redondo"><Icono n="libro" /></span><span className="crece"><strong>Panel de administración</strong></span><Icono n="flecha" t={16} /></Link>}
      <section className="tarjeta pila">
        <div className="quien fila" style={{ gap: 12 }}><img className="avatar" src="/dr-adam.jpg" alt="Dr. Adam Arévalo" /><div className="crece"><p className="antetitulo">Hablemos</p><p className="mini">¿Dudas sobre la app o sobre el Método Volver a Ti?</p></div></div>
        <BotonWhatsApp />
        <p className="mini">WhatsApp no es un servicio de emergencias. Si estás en peligro, llama al número de emergencias de tu país.</p>
      </section>
      <Redes />
      <Salir />
      <p className="mini" style={{ textAlign: "center" }}>Volver a Ti es una herramienta de bienestar y educación. No sustituye la atención médica, psicológica ni psiquiátrica.<br /><Link href="/legal/privacidad">Privacidad</Link> · <Link href="/legal/terminos">Términos</Link></p>
    </>
  );
}
