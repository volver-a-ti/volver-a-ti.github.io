import Link from "next/link";
import { notFound } from "next/navigation";

// BORRADOR: textos provisionales que deben revisarse con asesoría legal según los países donde opere la app.
const DOCS: Record<string, { titulo: string; parrafos: string[] }> = {
  privacidad: { titulo: "Política de privacidad (borrador)", parrafos: [
    "Este texto es un borrador pendiente de revisión legal. No constituye una declaración de cumplimiento normativo.",
    "Qué guardamos: tu nombre, correo, las respuestas opcionales de bienvenida, tus hábitos, tu diario, tus registros de ánimo y de sueño, tu progreso en los retos y tu membresía.",
    "Quién puede verlo: tu diario, tus emociones, tu sueño, tus respuestas de bienvenida y tus respuestas en los retos solo las puedes ver tú. Ni el Dr. Adam Arévalo ni el equipo pueden leerlas desde la plataforma: el panel de administración solo muestra cifras agregadas.",
    "Analítica: registramos eventos de uso sin contenido personal (por ejemplo, «completó un día de reto») en nuestra propia base de datos, sin herramientas publicitarias externas. Se borran a los 13 meses.",
    "Pagos: los procesa Stripe. No guardamos datos de tarjetas.",
    "Tus derechos: desde Mi espacio › Privacidad puedes descargar todos tus datos, borrar tus respuestas de bienvenida o eliminar tu cuenta y todo su contenido.",
    "Datos sensibles: la información emocional y de bienestar femenino se trata como especialmente protegida y solo se usa para darte el servicio.",
  ] },
  terminos: { titulo: "Términos de uso (borrador)", parrafos: [
    "Este texto es un borrador pendiente de revisión legal.",
    "Volver a Ti es una herramienta de bienestar y educación. No ofrece diagnósticos, tratamientos ni sustituye la atención médica, psicológica o psiquiátrica.",
    "Si estás en peligro o en una emergencia, llama al número de emergencias de tu país.",
    "Las suscripciones se renuevan automáticamente hasta que las canceles desde Mi espacio › Membresía.",
  ] },
};
export default async function Legal({ params }: { params: Promise<{ doc: string }> }) {
  const d = DOCS[(await params).doc]; if (!d) notFound();
  return (
    <main className="app" style={{ paddingBottom: 40 }}>
      <Link href="/" className="mini">← Volver</Link>
      <h1>{d.titulo}</h1>
      {d.parrafos.map((p, i) => <p key={i} className={i === 0 ? "aviso" : ""}>{p}</p>)}
    </main>
  );
}
