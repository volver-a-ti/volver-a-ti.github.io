import Link from "next/link";
import { sesion, nivelActual } from "@/lib/datos";
import { BotonesPlan, Portal, VerPlanes } from "./Botones";

export const metadata = { title: "Membresía" };
const dinero = (c: number | null, m = "usd") => (c === null ? null : new Intl.NumberFormat("es", { style: "currency", currency: m.toUpperCase() }).format(c / 100));

export default async function Membresia({ searchParams }: { searchParams: Promise<{ ok?: string; cancelado?: string; reto?: string }> }) {
  const { sb } = await sesion();
  const [nivel, sp, { data: planes }, { data: subs }, { data: manual }] = await Promise.all([
    nivelActual(), searchParams, sb.from("planes").select("*").eq("activo", true).order("orden"),
    sb.from("suscripciones").select("plan,estado,intervalo,periodo_fin,cancelar_al_final,proveedor").in("estado", ["active", "trialing", "past_due"]).order("actualizado", { ascending: false }).limit(1),
    sb.from("accesos_manuales").select("nivel,hasta,motivo").not("nivel", "is", null),
  ]);
  const sub = subs?.[0];
  const pagosActivos = !!process.env.STRIPE_SECRET_KEY;
  return (
    <>
      <VerPlanes />
      <Link href="/mi-espacio" className="mini">← Mi espacio</Link>
      <header className="pila"><p className="antetitulo">Membresía</p><h1>Elige el plan que se adapte a ti</h1></header>
      {sp.reto && !sub && nivel === "gratis" && <p className="aviso">Con Volver a Ti Plus continúas tu reto donde lo dejaste, y desbloqueas el resto de retos, meditaciones y recetas.</p>}
      {sp.ok && <p className="aviso" role="status">¡Gracias! Estamos confirmando tu pago. Tu acceso se activa en cuanto el banco lo confirma (normalmente en segundos).</p>}
      {sp.cancelado && <p className="aviso">El pago no se completó. No se ha cobrado nada.</p>}
      <section className="tarjeta suave">
        <p className="antetitulo">Tu nivel actual</p>
        <h3>Volver a Ti {nivel === "gratis" ? "Gratis" : nivel === "plus" ? "Plus" : "Premium"}</h3>
        {sub && <p className="tenue">{sub.estado === "past_due" ? "Hay un problema con tu último pago. Actualiza tu método de pago para no perder el acceso. " : ""}
          {sub.cancelar_al_final ? "Se cancelará" : "Se renueva"} el {sub.periodo_fin ? new Date(sub.periodo_fin).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" }) : "–"}.</p>}
        {!sub && manual?.length ? <p className="tenue">Acceso concedido por el equipo{manual[0].hasta ? ` hasta el ${new Date(manual[0].hasta).toLocaleDateString("es")}` : ""}.</p> : null}
        {!sub && nivel === "premium" && !manual?.length && <p className="tenue">Incluido en tu acompañamiento personalizado.</p>}
        {sub?.proveedor === "stripe" && <Portal />}
      </section>
      {!pagosActivos && <p className="aviso">Los pagos todavía no están activados en este entorno. Los precios son propuestos y editables desde el panel.</p>}
      {(planes ?? []).filter((p) => p.id !== "gratis").map((p) => (
        <section key={p.id} className={`tarjeta ${p.id === "premium" ? "destacada" : ""}`}>
          <p className="antetitulo">{p.nombre}</p>
          <h2>{dinero(p.precio_mensual_cents, p.moneda)}<span style={{ fontSize: "1rem" }}> / mes</span>{p.precio_anual_cents ? <span className="tenue" style={{ fontSize: ".9rem", fontFamily: "var(--cuerpo)" }}> · o {dinero(p.precio_anual_cents, p.moneda)} al año</span> : null}</h2>
          <p className={p.id === "premium" ? "" : "tenue"}>{p.descripcion}</p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>{p.beneficios.map((b: string) => <li key={b}>{b}</li>)}</ul>
          {!sub && <BotonesPlan plan={p.id} anual={!!p.precio_anual_cents} claro={p.id === "premium"} activo={pagosActivos} />}
        </section>
      ))}
      <section className="tarjeta">
        <p className="antetitulo">Acompañamiento 1:1</p>
        <h3>Mi proceso Volver a Ti</h3>
        <p className="tenue">Sesiones personalizadas con el Dr. Adam Arévalo.</p>
        <Link className="boton linea" href="/mi-espacio/acompanamiento">Saber más</Link>
      </section>
      <p className="mini">Las suscripciones se renuevan automáticamente. Puedes cancelar cuando quieras desde esta página; mantienes el acceso hasta el final del periodo pagado.</p>
    </>
  );
}
