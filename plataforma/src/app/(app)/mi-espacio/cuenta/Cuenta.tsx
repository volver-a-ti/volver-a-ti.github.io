"use client";
import { useEffect, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";

export function Cuenta({ nuevaClave }: { nuevaClave: boolean }) {
  const [clave, setClave] = useState(""); const [msg, setMsg] = useState("");
  const [tema, setTemaE] = useState("sistema");
  useEffect(() => { const m = document.cookie.match(/(?:^|; )tema=(claro|oscuro)/); setTemaE(m ? m[1] : "sistema"); }, []);
  function setTema(t: string) {
    setTemaE(t);
    if (t === "sistema") { delete document.documentElement.dataset.tema; document.cookie = "tema=; path=/; max-age=0"; location.reload(); }
    else { document.documentElement.dataset.tema = t; document.cookie = `tema=${t}; path=/; max-age=31536000; samesite=lax`; }
  }
  return (
    <>
      <section className="tarjeta pila">
        <h3>Apariencia</h3>
        <div className="opciones">{[["sistema", "Automático (oscuro de noche)"], ["claro", "Siempre claro"], ["oscuro", "Siempre oscuro"]].map(([k, t]) => <button key={k} className="opcion" aria-pressed={tema === k} onClick={() => setTema(k)}>{t}</button>)}</div>
      </section>
      <section className={`tarjeta pila ${nuevaClave ? "alerta" : ""}`}>
        <h3>{nuevaClave ? "Crea tu contraseña nueva" : "Cambiar contraseña"}</h3>
        <label>Contraseña nueva<input type="password" minLength={8} autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} /></label>
        <button className="boton" disabled={clave.length < 8} onClick={async () => {
          const { error } = await supabaseNavegador().auth.updateUser({ password: clave });
          setMsg(error ? "No se pudo cambiar. Si el enlace caducó, pide uno nuevo." : "Contraseña actualizada."); setClave("");
        }}>Guardar</button>
        {msg && <p className="mini" role="status">{msg}</p>}
      </section>
    </>
  );
}
