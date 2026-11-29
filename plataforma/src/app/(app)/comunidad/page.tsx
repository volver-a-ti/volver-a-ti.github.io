import { Icono } from "@/components/Icono";
import { Avisame } from "./Avisame";
import { Volver } from "@/components/Volver";
import { Fondo } from "@/components/Ilustracion";

export const metadata = { title: "Comunidad" };
// Fase 2: la comunidad requiere moderación, denuncias, bloqueo y normas antes de abrirse. No se muestran publicaciones ficticias.
export default function Comunidad() {
  return (
    <>
      <Volver alternativa="/mi-espacio" texto="Mi espacio" />
      <header className="portada con-foto aparece" style={{ minHeight: 460 }}><Fondo foto="/fotos/reconectar-montana.jpg" clave="comunidad" posicion="50% 50%" /><p className="antetitulo">Círculo Volver a Ti</p><h1>Un círculo para <em>elegirte en compañía</em></h1></header>
      <section className="tarjeta vacio pila" style={{ alignItems: "center" }}>
        <span style={{ color: "var(--champan)" }}><Icono n="comunidad" t={40} /></span>
        <h3>Muy pronto</h3>
        <p className="tenue">Estamos preparando el Círculo con cuidado: grupos por retos e intereses, encuentros en directo, masterclasses y la opción de participar con seudónimo.</p>
        <p className="tenue">Antes de abrirlo queremos tener lista la moderación, las normas de convivencia y las herramientas para denunciar y bloquear.</p>
        <Avisame />
      </section>
      <p className="aviso">Tu diario, tus emociones y tu seguimiento nunca se comparten en la comunidad.</p>
    </>
  );
}
