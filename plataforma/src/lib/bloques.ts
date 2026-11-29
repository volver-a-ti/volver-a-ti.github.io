// Bloques reutilizables con los que se construye cada día de un reto (editor visual del panel).
export type Bloque =
  | { tipo: "texto"; titulo?: string; texto: string }
  | { tipo: "video"; titulo?: string; url: string }
  | { tipo: "audio"; titulo?: string; ruta: string }            // ruta en bucket «contenido» o URL
  | { tipo: "contenido"; titulo?: string; contenido_id: string }
  | { tipo: "reflexion"; id: string; pregunta: string }
  | { tipo: "pregunta"; id: string; pregunta: string; opciones: string[] }
  | { tipo: "checklist"; id: string; titulo?: string; items: string[] }
  | { tipo: "descargable"; titulo: string; url: string }
  | { tipo: "habito"; clave: string; texto?: string };

export const TIPOS_BLOQUE: { tipo: Bloque["tipo"]; nombre: string; nuevo: () => Bloque }[] = [
  { tipo: "texto", nombre: "Texto", nuevo: () => ({ tipo: "texto", titulo: "", texto: "" }) },
  { tipo: "video", nombre: "Vídeo", nuevo: () => ({ tipo: "video", titulo: "", url: "" }) },
  { tipo: "audio", nombre: "Audio", nuevo: () => ({ tipo: "audio", titulo: "", ruta: "" }) },
  { tipo: "contenido", nombre: "Contenido de la biblioteca", nuevo: () => ({ tipo: "contenido", titulo: "", contenido_id: "" }) },
  { tipo: "reflexion", nombre: "Reflexión (respuesta escrita)", nuevo: () => ({ tipo: "reflexion", id: "r" + Math.random().toString(36).slice(2, 7), pregunta: "" }) },
  { tipo: "pregunta", nombre: "Pregunta con opciones", nuevo: () => ({ tipo: "pregunta", id: "p" + Math.random().toString(36).slice(2, 7), pregunta: "", opciones: [] }) },
  { tipo: "checklist", nombre: "Checklist", nuevo: () => ({ tipo: "checklist", id: "c" + Math.random().toString(36).slice(2, 7), items: [] }) },
  { tipo: "descargable", nombre: "Material descargable", nuevo: () => ({ tipo: "descargable", titulo: "", url: "" }) },
  { tipo: "habito", nombre: "Activar un hábito", nuevo: () => ({ tipo: "habito", clave: "agua", texto: "" }) },
];

/** URL segura para mostrar: solo https o rutas internas de Storage */
export const esUrlExterna = (u: string) => /^https:\/\//i.test(u);
