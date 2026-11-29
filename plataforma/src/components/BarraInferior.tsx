"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icono } from "./Icono";

const ITEMS = [["/hoy", "hoy", "Hoy"], ["/retos", "trofeo", "Retos"], ["/bienestar", "loto", "Bienestar"], ["/comunidad", "comunidad", "Comunidad"], ["/mi-espacio", "persona", "Mi espacio"]];
export function BarraInferior() {
  const ruta = usePathname();
  return (
    <nav className="barra" aria-label="Navegación principal">
      <ul>
        {ITEMS.map(([href, icono, texto]) => (
          <li key={href}><Link href={href} aria-current={ruta.startsWith(href) ? "page" : undefined}><Icono n={icono} t={21} />{texto}</Link></li>
        ))}
      </ul>
    </nav>
  );
}
