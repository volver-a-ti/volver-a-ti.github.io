import Link from "next/link";
import { Marca } from "@/components/Icono";
import { Respiracion } from "@/app/(app)/contenido/[id]/Interactivos";

export const metadata = { title: "Haz una pausa", description: "Una respiración guiada de un minuto, sin registrarte." };

// Prueba sin cuenta: una pausa de 1 minuto antes de pedir nada.
export default function Probar() {
  return (
    <main className="app" style={{ paddingBottom: 40 }}>
      <header className="cabecera"><Link href="/" style={{ textDecoration: "none" }}><Marca /></Link><Link className="boton linea s" href="/entrar">Entrar</Link></header>
      <section className="pila aparece">
        <p className="antetitulo">Una pausa de 1 minuto</p>
        <h1>Inhala en 4, <em>exhala en 6.</em></h1>
        <p className="tenue">Siéntate, afloja los hombros y sigue el círculo. Cuando exhalas más largo de lo que inhalas, el cuerpo suele bajar el ritmo.</p>
      </section>
      <Respiracion patron={{ inhala: 4, sostiene: 0, exhala: 6, pausa: 0 }} ciclos={6} minutos={1}
        final={{ antetitulo: "Lo hiciste", titulo: "Así se siente volver a ti.", texto: "Crea tu cuenta gratis para tener tu plan, tus retos y guardar tu progreso.", href: "/registro", boton: "Crear mi cuenta gratis", secundario: { href: "/", texto: "Ahora no" } }} />
      <p className="mini" style={{ textAlign: "center" }}>Sin registro. Si te mareas, vuelve a respirar a tu ritmo.</p>
    </main>
  );
}
