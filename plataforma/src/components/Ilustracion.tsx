// Ilustraciones botánicas suaves generadas en SVG (sin archivos externos).
// Sustituyen a la fotografía mientras no haya imágenes con licencia; cada clave da siempre la misma escena.

export type Tono = "bosque" | "salvia" | "arena" | "noche" | "amanecer" | "niebla";

const TONOS: Record<Tono, { a: string; b: string; c: string; luz: string }> = {
  bosque:   { a: "#9db3a6", b: "#4f6f61", c: "#1e3a31", luz: "rgba(255,241,214,.75)" },
  salvia:   { a: "#c9d6cc", b: "#8fa89a", c: "#3f5f52", luz: "rgba(255,250,236,.8)" },
  arena:    { a: "#efe3cc", b: "#c9a978", c: "#7a5c3a", luz: "rgba(255,247,228,.85)" },
  noche:    { a: "#3d5a4f", b: "#1f3a31", c: "#0b1713", luz: "rgba(230,214,180,.55)" },
  amanecer: { a: "#f1dcc4", b: "#b9a487", c: "#4f6f61", luz: "rgba(255,236,205,.9)" },
  niebla:   { a: "#eef2ec", b: "#b9c8bd", c: "#6f8a7c", luz: "rgba(255,255,255,.85)" },
};
const ORDEN: Tono[] = ["bosque", "salvia", "arena", "amanecer", "noche", "niebla"];

const hash = (s: string) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

/** Rama con hojas; `x`,`y` base, `esc` escala, `giro` en grados */
function Rama({ x, y, esc, giro, op }: { x: number; y: number; esc: number; giro: number; op: number }) {
  const hojas = [[-10, -40, -35], [12, -70, 30], [-12, -100, -30], [12, -128, 28], [-8, -152, -26], [6, -172, 20]];
  return (
    <g transform={`translate(${x} ${y}) rotate(${giro}) scale(${esc})`} opacity={op}>
      <path d="M0 0 C 4 -60, -6 -120, 4 -185" fill="none" stroke="#fff" strokeWidth="1.2" />
      {hojas.map(([hx, hy, r], i) => (
        <path key={i} transform={`translate(${hx > 0 ? 2 : -2} ${hy}) rotate(${r})`} d="M0 0 C 10 -8, 26 -6, 34 0 C 26 6, 10 8, 0 0 Z"
          fill="rgba(255,255,255,.16)" stroke="#fff" strokeWidth=".9" style={{ transformBox: "fill-box" }} />
      ))}
    </g>
  );
}

export function Ilustracion({ clave, tono, luna }: { clave: string; tono?: Tono; luna?: boolean }) {
  const h = hash(clave);
  const t = TONOS[tono ?? ORDEN[h % ORDEN.length]];
  const id = `g${h.toString(36)}`;
  const lx = 55 + (h % 35), ly = 18 + ((h >> 3) % 20);
  return (
    <svg className="ilustracion" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2=".35" y2="1">
          <stop offset="0" stopColor={t.a} /><stop offset=".55" stopColor={t.b} /><stop offset="1" stopColor={t.c} />
        </linearGradient>
        <radialGradient id={`${id}l`} cx={`${lx}%`} cy={`${ly}%`} r="55%">
          <stop offset="0" stopColor={t.luz} /><stop offset="1" stopColor={t.luz} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#${id}f)`} />
      <rect width="400" height="300" fill={`url(#${id}l)`} />
      {luna && <circle cx={lx * 4} cy={ly * 3} r="16" fill="rgba(255,248,232,.85)" />}
      <path d={`M0 ${240 + (h % 20)} C 120 ${210 + (h % 30)}, 260 ${265 - (h % 25)}, 400 ${225 + (h % 30)} L400 300 L0 300 Z`} fill="rgba(15,26,22,.18)" />
      <Rama x={300 + (h % 70)} y={310} esc={1.05 + (h % 5) / 10} giro={-12 + (h % 20)} op={.55} />
      <Rama x={40 + ((h >> 4) % 60)} y={320} esc={.75} giro={8 + ((h >> 2) % 16)} op={.32} />
    </svg>
  );
}

/** Tono sugerido por sección o momento */
export const TONO_SECCION: Record<string, Tono> = { descansa: "noche", respira: "niebla", nutre: "arena", muevete: "salvia", interior: "amanecer", biblioteca: "bosque" };

/** Fotografías propias del Dr. Adam por sección (si no hay, se usa la ilustración) */
export const FOTO_SECCION: Record<string, string> = {
  biblioteca: "/fotos/adam-podcast.jpg", muevete: "/fotos/muevete-yoga.jpg",
  descansa: "/fotos/descansa-lampara.jpg", respira: "/fotos/respira-valle.jpg",
  nutre: "/fotos/nutre-bowl.jpg", interior: "/fotos/interior-banco.jpg",
};
/** Portadas de retos (fotos de Unsplash, licencia libre). La portada subida desde el panel tiene prioridad. */
export const FOTO_RETO: Record<string, string> = {
  eligiendote: "/fotos/eligiendote-horizonte.jpg", "dormir-mejor": "/fotos/dormir-ventanal.jpg",
  reconectar: "/fotos/reconectar-montana.jpg", autoestima: "/fotos/autoestima-mar.jpg",
  "amor-propio": "/fotos/interior-banco.jpg", "alimentacion-consciente": "/fotos/nutre-bowl.jpg",
  "bienestar-integral": "/fotos/respira-valle.jpg", "desconexion-digital": "/fotos/descansa-lampara.jpg",
  "movimiento-consciente": "/fotos/movimiento-sol.jpg", "organizacion-emocional": "/fotos/organizacion-planner.jpg",
  "transformar-habitos": "/fotos/habitos-cafe.jpg", "escritura-reflexion": "/fotos/escritura-pluma.jpg",
  limites: "/fotos/limites-bosque.jpg", "tiempo-personal": "/fotos/tiempo-manta.jpg",
  "despues-ruptura": "/fotos/ruptura-lluvia.jpg",
};
/** Portada de Hoy según el momento del día */
export const FOTO_MOMENTO: Record<string, string> = { manana: "/fotos/respira-valle.jpg", tarde: "/fotos/eligiendote-horizonte.jpg", noche: "/fotos/descansa-lampara.jpg" };
/** Portadas de contenidos del contenido inicial (por su identificador fijo). La portada subida en el panel tiene prioridad. */
export const FOTO_CONTENIDO: Record<string, string> = {
  "016b7c01-d298-2eb2-e36b-295a05b93781": "/fotos/desayuno-te.jpg",    // Avena de la noche con fruta
  "e8b5ec89-d14e-074a-b62b-9938c7c29c6a": "/fotos/receta-fruta.jpg",   // Yogur con fruta y semillas
  "0807aad4-13af-16cf-74df-58651ae79120": "/fotos/lluvia-noche.jpg",        // Lluvia suave
  "96fe4550-3e38-0e71-695a-f4d1964a70ba": "/fotos/te-limon-libro.jpg",  // Soltar el día
  "aa415908-72a5-feca-d8ad-02145d4cd97a": "/fotos/lectura-te-flores.jpg",   // Preguntas para conocerte
  "7a58226b-61bf-cbe7-652c-fa59e18563f6": "/fotos/lectura-te-flores.jpg",       // Qué es el apego
  "055efa69-fdf7-ef9c-8c9c-b7ec7df66bc7": "/fotos/receta-yogur.jpg",     // Batido verde (provisional)
};

/** Fondo de portada: foto si existe, ilustración botánica si no */
export function Fondo({ foto, clave, tono, luna, posicion = "50% 25%" }: { foto?: string | null; clave: string; tono?: Tono; luna?: boolean; posicion?: string }) {
  if (foto) return <img className="ilustracion" src={foto} alt="" style={{ objectFit: "cover", objectPosition: posicion }} />;
  return <Ilustracion clave={clave} tono={tono} luna={luna} />;
}
