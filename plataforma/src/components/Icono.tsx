// Iconos de trazo fino propios (sin dependencias). Siguen el color del texto.
const P: Record<string, string> = {
  instagram: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm5.2-1.8h.01",
  facebook: "M14.5 21v-7.5H17l.5-3h-3V8.6c0-.9.4-1.6 1.6-1.6h1.6V4.3c-.4-.1-1.4-.2-2.5-.2-2.4 0-3.7 1.4-3.7 3.9v2.5H9v3h2.5V21",
  loto: "M12 20c-4-1-7-4-7-8 2 0 4 1 5 2-1-3 0-6 2-9 2 3 3 6 2 9 1-1 3-2 5-2 0 4-3 7-7 8Z",
  hoy: "M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z",
  trofeo: "M8 4h8v4a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4m8-4h3a3 3 0 0 1-3 4M12 12v4m-4 4h8m-6-4h4",
  comunidad: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3 20c0-3 2-5 5-5s5 2 5 5m-1-4c1-.6 2.4-1 4-1 3 0 5 2 5 5",
  persona: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8c0-4 3-6 7-6s7 2 7 6",
  luna: "M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10Z",
  aire: "M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h8",
  plato: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm0-4a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  pesa: "M6 8v8M3 10v4m15-6v8m3-6v4M6 12h12",
  corazon: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z",
  libro: "M4 5a2 2 0 0 1 2-2h5v17H6a2 2 0 0 0-2 2zm16 0a2 2 0 0 0-2-2h-5v17h5a2 2 0 0 1 2 2z",
  pluma: "M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16zM14 7l3 3",
  agua: "M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11Z",
  sol: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0-14v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  estrella: "m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7Z",
  pasos: "M8 3c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5Zm8 6c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5ZM6 17h4m6 4h4",
  pausa: "M9 5v14m6-14v14",
  circulo: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z",
  check: "m5 12 5 5 9-10",
  candado: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
  flecha: "m9 5 7 7-7 7",
  atras: "m15 5-7 7 7 7",
  play: "M8 5v14l11-7z",
  mas: "M12 5v14M5 12h14",
  campana: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zm4 4h4",
  chat: "M4 5h16v11H9l-5 4z",
  descarga: "M12 4v11m-5-5 5 5 5-5M5 20h14",
  compartir: "M12 4v12M7 9l5-5 5 5M5 14v6h14v-6",
};
export function Icono({ n, t = 22, className }: { n: string; t?: number; className?: string }) {
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={P[n] ?? P.circulo} />
    </svg>
  );
}
/** Loto de la marca (mismo dibujo que el icono de la app) */
export function Loto({ t = 24 }: { t?: number }) {
  return (
    <svg width={t} height={t} viewBox="0 0 320 220" fill="none" stroke="currentColor" strokeWidth={17} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g transform="translate(160 175)">
        <path d="M0 -150 C 34 -110 40 -60 0 0 C -40 -60 -34 -110 0 -150 Z" />
        <path d="M-12 -4 C -42 -70 -88 -96 -128 -96 C -120 -46 -76 -8 -12 -4 Z" />
        <path d="M12 -4 C 42 -70 88 -96 128 -96 C 120 -46 76 -8 12 -4 Z" />
        <path d="M-150 -6 C -110 18 -60 22 0 6 C 60 22 110 18 150 -6" />
      </g>
    </svg>
  );
}
export function Marca() {
  return <span className="marca"><Loto t={26} />VOLVER A TI</span>;
}
