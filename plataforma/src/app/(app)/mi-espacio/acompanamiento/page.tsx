import Link from "next/link";
import { sesion } from "@/lib/datos";
import { BotonWhatsApp } from "@/components/Contacto";
import { Fondo } from "@/components/Ilustracion";

export const metadata = { title: "Mi proceso Volver a Ti" };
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
      <header className="portada con-foto aparece" style={{ minHeight: 480 }}><Fondo foto="/fotos/adam-consulta.jpg" clave="acompanamiento" posicion="50% 22%" /><p className="antetitulo">Acompañamiento 1:1 · Dr. Adam Arévalo</p><h1>Mi proceso <em>Volver a Ti</em></h1></header>
      {activa ? (
        <section className="tarjeta destacada pila">
          <p>Tu espacio privado con el Dr. Adam: tus sesiones, tu ruta, tus prácticas y vuestros mensajes.</p>
          <a className="boton claro" href={url}>Entrar a mi proceso</a>
          <p className="mini" style={{ color: "rgba(255,255,255,.75)" }}>Entras con el mismo correo y contraseña.</p>
        </section>
      ) : (
        <section className="tarjeta pila">
          <p className="tenue">Un programa de sesiones personalizadas con el Dr. Adam Arévalo, con un plan individual, recursos y seguimiento entre sesiones.</p>
          <p className="tenue">Las plazas son limitadas. Si te interesa, escríbenos y te contamos cómo funciona.</p>
          <BotonWhatsApp texto="Quiero información" url={aj?.whatsapp} />
        </section>
      )}
    </>
  );
}
