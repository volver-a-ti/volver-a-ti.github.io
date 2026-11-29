"use client";
import { useEffect, useState } from "react";
import { registrar } from "@/lib/eventos";
import { Icono } from "@/components/Icono";

/** Registra el interés en la comunidad (lo ve el equipo en Actividades del panel como «comunidad_aviso»). */
export function Avisame() {
  const [hecho, setHecho] = useState(false);
  useEffect(() => { try { setHecho(localStorage.getItem("vat_comunidad_aviso") === "1"); } catch { /* sin almacenamiento */ } }, []);
  if (hecho) return <p className="tenue" role="status"><Icono n="check" t={16} /> Te avisaremos en cuanto abra. Gracias por querer formar parte.</p>;
  return (
    <button className="boton" onClick={() => { registrar("comunidad_aviso"); setHecho(true); try { localStorage.setItem("vat_comunidad_aviso", "1"); } catch { /* sin almacenamiento */ } }}>
      <Icono n="campana" t={18} />Avísame cuando abra
    </button>
  );
}
