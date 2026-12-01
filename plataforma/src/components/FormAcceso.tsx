"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";

const traducir = (m: string) =>
  /invalid login/i.test(m) ? "El correo o la contraseña no coinciden." :
  /already registered|already exists/i.test(m) ? "Ya existe una cuenta con ese correo. Prueba a entrar." :
  /password/i.test(m) && /6|characters|short/i.test(m) ? "La contraseña debe tener al menos 8 caracteres." :
  /not confirmed/i.test(m) ? "Confirma tu correo con el enlace que te enviamos." :
  /rate/i.test(m) ? "Demasiados intentos. Espera un momento." : "Algo no salió bien. Inténtalo de nuevo.";

export function FormAcceso({ modo }: { modo: "entrar" | "registro" | "recuperar" }) {
  const sb = supabaseNavegador();
  const router = useRouter();
  const volver = useSearchParams().get("volver") || "/hoy";
  const [error, setError] = useState(""); const [ok, setOk] = useState(""); const [cargando, setCargando] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); setOk(""); setCargando(true);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim(), clave = String(f.get("clave") ?? "");
    const base = location.origin; // la misma dirección desde la que se registra (ambas están permitidas en Supabase)
    try {
      if (modo === "entrar") {
        const { error } = await sb.auth.signInWithPassword({ email, password: clave });
        if (error) throw error;
        router.replace(volver.startsWith("/") && !volver.startsWith("//") ? volver : "/hoy"); router.refresh();
      } else if (modo === "registro") {
        if (clave.length < 8) throw new Error("password 8 characters");
        if (!f.get("acepto")) { setError("Para crear tu cuenta necesitas aceptar la política de privacidad."); return; }
        const { data, error } = await sb.auth.signUp({ email, password: clave,
          options: { data: { nombre: String(f.get("nombre")).trim(), origen: "app" }, emailRedirectTo: `${base}/auth/confirmar?siguiente=/bienvenida` } });
        if (error) throw error;
        if (data.session) { router.replace("/bienvenida"); router.refresh(); }
        else setOk("Te enviamos un correo para confirmar tu cuenta. Ábrelo desde este dispositivo.");
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${base}/auth/confirmar?siguiente=/mi-espacio/cuenta?nueva=1` });
        if (error) throw error;
        setOk("Si existe una cuenta con ese correo, te llegará un enlace para crear una contraseña nueva.");
      }
    } catch (err) { setError(traducir((err as Error).message)); } finally { setCargando(false); }
  }

  return (
    <form onSubmit={enviar} className="tarjeta pila aparece">
      {modo !== "recuperar" && process.env.NEXT_PUBLIC_LOGIN_GOOGLE === "1" && (<>
        <button type="button" className="boton sutil ancho" onClick={async () => {
          const base = location.origin; // la misma dirección desde la que se registra (ambas están permitidas en Supabase)
          const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${base}/auth/confirmar?siguiente=${modo === "registro" ? "/bienvenida" : encodeURIComponent(volver)}` } });
          if (error) setError("No se pudo conectar con Google. Inténtalo de nuevo.");
        }}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C1 16.5 0 20.1 0 24s1 7.5 2.6 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.8-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>
          Continuar con Google
        </button>
        <p className="mini" style={{ textAlign: "center" }}>o con tu correo</p>
      </>)}
      {modo === "registro" && <label>Tu nombre<input type="text" name="nombre" required autoComplete="given-name" maxLength={60} /></label>}
      <label>Correo electrónico<input type="email" name="email" required autoComplete="email" /></label>
      {modo !== "recuperar" && <label>Contraseña<input type="password" name="clave" required minLength={modo === "registro" ? 8 : 6} autoComplete={modo === "registro" ? "new-password" : "current-password"} /></label>}
      {modo === "registro" && (
        <label style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, fontWeight: 400 }}>
          <input type="checkbox" name="acepto" style={{ marginTop: 4 }} />
          <span>He leído la <Link href="/legal/privacidad" target="_blank">política de privacidad</Link> y entiendo que Volver a Ti es una herramienta de bienestar que no sustituye la atención de profesionales de la salud.</span>
        </label>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {ok && <p className="aviso" role="status">{ok}</p>}
      <button className="boton ancho" disabled={cargando}>{cargando ? "Un momento…" : modo === "entrar" ? "Entrar" : modo === "registro" ? "Crear mi cuenta" : "Enviar enlace"}</button>
      <p className="mini" style={{ textAlign: "center" }}>
        {modo === "entrar" ? <><Link href="/registro">Crear una cuenta</Link> · <Link href="/recuperar">Olvidé mi contraseña</Link></> : <Link href="/entrar">Ya tengo cuenta</Link>}
      </p>
    </form>
  );
}
