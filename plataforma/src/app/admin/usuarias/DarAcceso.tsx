"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";

/** Regalo, beca o cortesía: concede Plus o Premium (o un programa) durante un tiempo. Queda auditado. */
export function DarAcceso({ id }: { id: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [a, setA] = useState({ nivel: "plus", programa: "", dias: "30", motivo: "" });
  if (!abierto) return <button className="enlace-texto mini" onClick={() => setAbierto(true)}>Dar acceso</button>;
  return (
    <div className="pila" style={{ minWidth: 220 }}>
      <select value={a.nivel} onChange={(e) => setA({ ...a, nivel: e.target.value })}><option value="plus">Plus</option><option value="premium">Premium</option><option value="">Solo programa</option></select>
      <input type="text" placeholder="Programa (opcional)" value={a.programa} onChange={(e) => setA({ ...a, programa: e.target.value })} />
      <input type="number" placeholder="Días (vacío = sin fin)" value={a.dias} onChange={(e) => setA({ ...a, dias: e.target.value })} />
      <input type="text" placeholder="Motivo" value={a.motivo} onChange={(e) => setA({ ...a, motivo: e.target.value })} />
      <button className="boton s" disabled={!a.nivel && !a.programa} onClick={async () => {
        await supabaseNavegador().from("accesos_manuales").insert({ user_id: id, nivel: a.nivel || null, programa: a.programa || null, motivo: a.motivo,
          hasta: a.dias ? new Date(Date.now() + Number(a.dias) * 864e5).toISOString() : null });
        setAbierto(false); router.refresh();
      }}>Conceder</button>
    </div>
  );
}
