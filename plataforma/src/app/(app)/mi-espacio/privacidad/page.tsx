import Link from "next/link";
import { AccionesPrivacidad } from "./AccionesPrivacidad";

export const metadata = { title: "Privacidad y datos" };
export default function Privacidad() {
  return (
    <>
      <Link href="/mi-espacio" className="mini">← Mi espacio</Link>
      <header className="pila"><p className="antetitulo">Privacidad y datos</p><h1>Tus datos son tuyos</h1></header>
      <section className="tarjeta">
        <h3>Quién puede ver qué</h3>
        <p className="tenue"><strong>Solo tú:</strong> tu diario, tus emociones, tu sueño, tus respuestas de bienvenida y tus respuestas en los retos. Ni el Dr. Adam ni el equipo pueden leerlos desde la plataforma.</p>
        <p className="tenue"><strong>El equipo:</strong> tu nombre, correo, membresía y si estás en un reto, para darte soporte. Las métricas del panel son agregadas.</p>
        <p className="tenue"><strong>Nadie más:</strong> no vendemos datos ni usamos herramientas publicitarias externas.</p>
        <Link href="/legal/privacidad">Leer la política de privacidad</Link>
      </section>
      <AccionesPrivacidad />
    </>
  );
}
