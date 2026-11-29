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
    const base = process.env.NEXT_PUBLIC_SITE_URL || location.origin;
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
