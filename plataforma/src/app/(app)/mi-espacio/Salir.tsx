"use client";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";
export function Salir() {
  const router = useRouter();
  return <button className="boton sutil ancho" onClick={async () => { await supabaseNavegador().auth.signOut(); router.replace("/entrar"); router.refresh(); }}>Cerrar sesión</button>;
}
