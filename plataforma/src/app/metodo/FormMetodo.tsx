"use client";
import { useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import { registrar } from "@/lib/eventos";

export function FormMetodo({ nombreInicial, contactoInicial }: { nombreInicial: string; contactoInicial: string }) {
  const sb = supabaseNavegador();
  const [estado, setEstado] = useState<"" | "enviando" | "ok" | "error">("");
  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setEstado("enviando");
    const { data: { user } } = await sb.auth.getUser();
    const { error } = await sb.from("solicitudes_metodo").insert({
      user_id: user?.id ?? null,
      nombre: String(f.get("nombre")).trim(), contacto: String(f.get("contacto")).trim(),
      motivo: String(f.get("motivo") ?? "").trim(), disponibilidad: String(f.get("disponibilidad") ?? "").trim(),
    });
    if (error) { setEstado("error"); return; }
    registrar("metodo_solicitud");
    setEstado("ok");
  }
  if (estado === "ok") return (
    <section className="tarjeta destacada pila aparece" role="status">
      <p className="antetitulo">Solicitud recibida</p>
      <h2>Gracias por dar este paso.</h2>
      <p className="tenue">Te escribiremos al contacto que nos dejaste para coordinar la entrevista.</p>
    </section>
  );
  return (
    <form className="tarjeta pila" onSubmit={enviar}>
      <h3>Solicita tu entrevista</h3>
      <label>Tu nombre<input type="text" name="nombre" required maxLength={80} defaultValue={nombreInicial} autoComplete="name" /></label>
      <label>WhatsApp o correo para contactarte<input type="text" name="contacto" required minLength={3} maxLength={120} defaultValue={contactoInicial} /></label>
      <label>¿Qué te gustaría trabajar? (opcional)<textarea name="motivo" rows={4} maxLength={1500} /></label>
      <label>¿Qué días y horas te vienen mejor? (opcional)<input type="text" name="disponibilidad" maxLength={200} placeholder="Por ejemplo: tardes entre semana" /></label>
      {estado === "error" && <p className="error" role="alert">No pudimos enviar tu solicitud. Revisa tu conexión e inténtalo de nuevo.</p>}
      <button className="boton" disabled={estado === "enviando"}>{estado === "enviando" ? "Enviando…" : "Enviar solicitud"}</button>
      <p className="mini">Solo el Dr. Adam y su equipo verán esta información, y solo para contactarte.</p>
    </form>
  );
}
