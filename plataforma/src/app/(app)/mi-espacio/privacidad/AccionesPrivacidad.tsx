"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";

export function AccionesPrivacidad() {
  const router = useRouter();
  const [confirmar, setConfirmar] = useState("");
  const [estado, setEstado] = useState("");
  async function eliminar() {
    setEstado("eliminando");
    const r = await fetch("/api/cuenta/eliminar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmacion: confirmar }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setEstado(j.error ?? "No se pudo eliminar la cuenta."); return; }
    await supabaseNavegador().auth.signOut();
    router.replace("/?cuenta=eliminada");
  }
  return (
    <>
      <section className="tarjeta pila">
        <h3>Descargar mis datos</h3>
        <p className="tenue">Un archivo con todo lo que guardaste: perfil, hábitos, diario, emociones, sueño, retos y membresía.</p>
        <a className="boton linea" href="/api/cuenta/exportar" download>Descargar (JSON)</a>
      </section>
      <section className="tarjeta alerta pila">
        <h3>Eliminar mi cuenta</h3>
        <p className="tenue">Se borrarán para siempre tu cuenta y todo su contenido. Si tienes una suscripción activa, cancélala antes en Membresía. Esta acción no se puede deshacer.</p>
        <label>Escribe ELIMINAR para confirmar<input type="text" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} autoComplete="off" /></label>
        <button className="boton peligro" disabled={confirmar !== "ELIMINAR" || estado === "eliminando"} onClick={eliminar}>Eliminar mi cuenta</button>
        {estado && estado !== "eliminando" && <p className="error" role="alert">{estado}</p>}
      </section>
    </>
  );
}
