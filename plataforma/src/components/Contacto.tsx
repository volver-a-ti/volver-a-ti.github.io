import { WHATSAPP, REDES } from "@/lib/contacto";
import { Icono } from "./Icono";

/** Botón para escribir directamente al Dr. Adam por WhatsApp */
export function BotonWhatsApp({ texto = "Escríbeme por WhatsApp", claro, url }: { texto?: string; claro?: boolean; url?: string | null }) {
  return (
    <a className={`boton ${claro ? "claro" : ""}`} href={url || WHATSAPP} target="_blank" rel="noopener">
      <Icono n="chat" t={18} />{texto}
    </a>
  );
}

/** Redes oficiales del Dr. Adam */
export function Redes({ titulo = "Sigue al Dr. Adam" }: { titulo?: string }) {
  return (
    <section className="tarjeta suave">
      <p className="antetitulo">{titulo}</p>
      {REDES.map((r) => (
        <a key={r.nombre} className="item" href={r.url} target="_blank" rel="noopener">
          <span className="icono-redondo"><Icono n={r.nombre === "YouTube" ? "play" : r.nombre === "Instagram" ? "instagram" : "facebook"} /></span>
          <span className="crece"><strong>{r.nombre}</strong><br /><span className="mini">{r.usuario}</span></span>
          <Icono n="flecha" t={16} />
        </a>
      ))}
    </section>
  );
}
