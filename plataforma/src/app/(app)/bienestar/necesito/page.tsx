import Link from "next/link";
import { contenidos, nivelActual, rango } from "@/lib/datos";
import { Necesito } from "./Necesito";

export const metadata = { title: "Lo que necesito hoy" };
export default async function Pagina() {
  const [todos, nivel] = await Promise.all([contenidos(), nivelActual()]);
  const conNecesidad = todos.filter((c) => c.etiquetas.some((e) => e.startsWith("necesito:")));
  return (
    <>
      <Link href="/bienestar" className="mini">← Bienestar</Link>
      <header className="pila"><p className="antetitulo">Lo que necesito hoy</p><h1>¿Qué necesitas en este momento?</h1><p className="tenue">Elige lo que más se parezca a cómo estás. No hay respuestas correctas.</p></header>
      <Necesito contenidos={conNecesidad} nivel={rango(nivel)} />
    </>
  );
}
