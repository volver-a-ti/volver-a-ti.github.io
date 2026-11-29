import { Icono } from "@/components/Icono";
import { Fondo } from "@/components/Ilustracion";

export const metadata = { title: "Comunidad" };
// Fase 2: la comunidad requiere moderación, denuncias, bloqueo y normas antes de abrirse. No se muestran publicaciones ficticias.
export default function Comunidad() {
  return (
    <>
      <header className="portada con-foto aparece" style={{ minHeight: 460 }}><Fondo foto="/fotos/adam-bienvenidas.jpg" clave="comunidad" posicion="50% 40%" /><p className="antetitulo">Círculo Volver a Ti</p><h1>Una comunidad de mujeres <em>que se eligen</em></h1></header>
      <section className="tarjeta vacio pila" style={{ alignItems: "center" }}>
        <span style={{ color: "var(--champan)" }}><Icono n="comunidad" t={40} /></span>
        <h3>Muy pronto</h3>
        <p className="tenue">Estamos preparando el Círculo con cuidado: grupos por retos e intereses, encuentros en directo, masterclasses y la opción de participar con seudónimo.</p>
        <p className="tenue">Antes de abrirlo queremos tener lista la moderación, las normas de convivencia y las herramientas para denunciar y bloquear.</p>
      </section>
      <p className="aviso">Tu diario, tus emociones y tu seguimiento nunca se comparten en la comunidad.</p>
    </>
  );
}
