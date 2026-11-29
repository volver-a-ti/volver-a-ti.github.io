"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador, hoyISO } from "@/lib/supabase/client";

type M = { id: string; fecha: string; texto: string; provisional: boolean };
export function Mensajes({ lista }: { lista: M[] }) {
  const sb = supabaseNavegador(); const router = useRouter();
  const [n, setN] = useState({ fecha: hoyISO(), texto: "" }); const [error, setError] = useState("");
  return (
    <>
      <section className="tarjeta pila">
        <div className="fila"><label style={{ width: 180 }}>Fecha<input type="date" value={n.fecha} onChange={(e) => setN({ ...n, fecha: e.target.value })} /></label>
          <label className="crece">Mensaje<input type="text" maxLength={400} value={n.texto} onChange={(e) => setN({ ...n, texto: e.target.value })} /></label></div>
        <button className="boton" disabled={!n.texto.trim()} onClick={async () => {
          const { error } = await sb.from("mensajes_dia").upsert({ fecha: n.fecha, texto: n.texto.trim(), provisional: false }, { onConflict: "fecha" });
          setError(error ? "No se pudo guardar." : ""); if (!error) { setN({ fecha: n.fecha, texto: "" }); router.refresh(); }
        }}>Guardar (sustituye el de esa fecha)</button>
        {error && <p className="error">{error}</p>}
      </section>
      <table className="tabla tarjeta"><tbody>{lista.map((m) => (
        <tr key={m.id}><td style={{ width: 110 }}>{m.fecha}</td><td>{m.texto}{m.provisional && <span className="etiqueta provisional" style={{ marginLeft: 6 }}>Provisional</span>}</td>
          <td><button className="enlace-texto mini" onClick={async () => { await sb.from("mensajes_dia").delete().eq("id", m.id); router.refresh(); }}>Borrar</button></td></tr>
      ))}</tbody></table>
    </>
  );
}
