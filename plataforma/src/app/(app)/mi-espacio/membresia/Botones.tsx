"use client";
import { useEffect, useState } from "react";
import { pagar } from "@/lib/pagar";
import { registrar } from "@/lib/eventos";

export function VerPlanes() { useEffect(() => { registrar("ver_planes"); }, []); return null; }

export function BotonesPlan({ plan, anual, claro, activo }: { plan: "plus" | "premium"; anual: boolean; claro?: boolean; activo: boolean }) {
  const [error, setError] = useState(""); const [ocupado, setOcupado] = useState(false);
  const ir = async (intervalo: "mes" | "anio") => { setOcupado(true); setError((await pagar({ tipo: "plan", plan, intervalo })) ?? ""); setOcupado(false); };
  return (
    <div className="pila">
      <div className="fila">
        <button className={`boton ${claro ? "claro" : ""}`} disabled={ocupado || !activo} onClick={() => ir("mes")}>Mensual</button>
        {anual && <button className={`boton ${claro ? "claro" : "linea"}`} disabled={ocupado || !activo} onClick={() => ir("anio")}>Anual</button>}
      </div>
      {error && <p className="error" role="alert" style={claro ? { color: "#fff" } : undefined}>{error}</p>}
    </div>
  );
}

export function Portal() {
  const [error, setError] = useState("");
  return (
    <>
      <button className="boton linea s" onClick={async () => {
        const r = await fetch("/api/stripe/portal", { method: "POST" }); const j = await r.json();
        if (j.url) location.href = j.url; else setError(j.error ?? "No se pudo abrir.");
      }}>Gestionar pago o cancelar</button>
      {error && <p className="error">{error}</p>}
    </>
  );
}
