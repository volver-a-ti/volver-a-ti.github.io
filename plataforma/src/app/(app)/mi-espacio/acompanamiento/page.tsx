import Link from "next/link";
import { sesion } from "@/lib/datos";
import { BotonWhatsApp } from "@/components/Contacto";
import { AGENDA } from "@/lib/contacto";
import { Fondo } from "@/components/Ilustracion";

export const metadata = { title: "Método Volver a Ti" };
// Integración con la app 1:1 existente (volver-a-ti.github.io): misma cuenta, mismos datos. No se duplica nada.
export default async function Acompanamiento() {
  const { sb, user } = await sesion();
  const [{ data: p }, { data: aj }, { data: ap }] = await Promise.all([
    sb.from("perfiles").select("estado,origen").eq("id", user.id).maybeSingle(),
    sb.from("ajustes").select("whatsapp").eq("id", 1).maybeSingle(),
    sb.from("ajustes_app").select("acompanamiento_url").eq("id", 1).maybeSingle(),
  ]);
  const activa = p?.origen === "acompanamiento" && p.estado === "activa";
  const url = ap?.acompanamiento_url ?? "https://volver-a-ti.github.io/";
  return (
    <>
      <Link href="/mi-espacio" className="mini">← Mi espacio</Link>
      <header className="portada con-foto aparece" style={{ minHeight: 480 }}><Fondo foto="/fotos/escritura-pluma.jpg" clave="acompanamiento" posicion="60% 50%" /><p className="antetitulo">Acompañamiento privado · Dr. Adam Arévalo</p><h1>Método <em>Volver a Ti</em></h1></header>
      {activa ? (
        <section className="tarjeta destacada pila">
          <p>Tu espacio privado con el Dr. Adam: tus sesiones, tu ruta, tus prácticas y vuestros mensajes.</p>
          <a className="boton claro" href={url}>Entrar al Método</a>
          <p className="mini" style={{ color: "rgba(255,255,255,.75)" }}>Entras con el mismo correo y contraseña.</p>
        </section>
      ) : (
        <section className="tarjeta pila">
          <p className="tenue">El acompañamiento privado del Dr. Adam Arévalo: sesiones personalizadas, un plan hecho para ti, recursos y seguimiento entre sesiones.</p>
          <p className="tenue">Las plazas son limitadas. Reserva tu sesión directamente en la agenda del Dr. Adam.</p>
          <a className="boton" href={AGENDA} target="_blank" rel="noopener">Agendar una sesión</a>
          <BotonWhatsApp texto="Prefiero escribir por WhatsApp" url={aj?.whatsapp} claro />
        </section>
      )}
    </>
  );
}
