"use client";
import { useRouter } from "next/navigation";

/** «Volver» que regresa a la pantalla desde la que se llegó; si se entró directo (enlace compartido), va a `alternativa`. */
export function Volver({ alternativa, texto = "Volver" }: { alternativa: string; texto?: string }) {
  const router = useRouter();
  return (
    <a href={alternativa} className="mini" onClick={(e) => {
      const desdeLaApp = typeof document !== "undefined" && document.referrer.startsWith(location.origin) && history.length > 1;
      if (desdeLaApp) { e.preventDefault(); router.back(); }
    }}>← {texto}</a>
  );
}
