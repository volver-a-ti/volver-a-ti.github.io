// Catálogos compartidos por la bienvenida, el plan, Hoy y Mi espacio. Sin dependencias: se prueba con node --test.

export type Momento = "manana" | "tarde" | "noche";
export type HabitoBase = { clave: string; nombre: string; icono: string; meta: number; unidad: string; momento: Momento };

export const HABITOS: HabitoBase[] = [
  { clave: "intencion", nombre: "Mi intención del día", icono: "sol", meta: 1, unidad: "", momento: "manana" },
  { clave: "agua", nombre: "Beber agua", icono: "agua", meta: 8, unidad: "vasos", momento: "manana" },
  { clave: "respirar", nombre: "Respirar con calma", icono: "aire", meta: 1, unidad: "", momento: "manana" },
  { clave: "meditar", nombre: "Meditar", icono: "loto", meta: 1, unidad: "", momento: "manana" },
  { clave: "caminar", nombre: "Caminar", icono: "pasos", meta: 1, unidad: "", momento: "tarde" },
  { clave: "ejercicio", nombre: "Moverme / ejercicio", icono: "pesa", meta: 1, unidad: "", momento: "tarde" },
  { clave: "comer_consciente", nombre: "Comer con atención", icono: "plato", meta: 1, unidad: "", momento: "tarde" },
  { clave: "pausa", nombre: "Pausa consciente", icono: "pausa", meta: 1, unidad: "", momento: "tarde" },
  { clave: "tiempo_personal", nombre: "Tiempo para mí", icono: "corazon", meta: 1, unidad: "", momento: "tarde" },
  { clave: "leer", nombre: "Leer", icono: "libro", meta: 1, unidad: "", momento: "noche" },
  { clave: "escribir", nombre: "Escribir en mi diario", icono: "pluma", meta: 1, unidad: "", momento: "noche" },
  { clave: "gratitud", nombre: "Gratitud", icono: "estrella", meta: 1, unidad: "", momento: "noche" },
  { clave: "pantallas", nombre: "Desconexión digital", icono: "luna", meta: 1, unidad: "", momento: "noche" },
  { clave: "dormir_hora", nombre: "Acostarme a mi hora", icono: "luna", meta: 1, unidad: "", momento: "noche" },
];
export const habitoPorClave = (c: string) => HABITOS.find((h) => h.clave === c);

export const OBJETIVOS = [
  ["descansar", "Descansar mejor"], ["calma", "Sentir más calma"], ["autoestima", "Quererme más"],
  ["habitos", "Crear hábitos saludables"], ["movimiento", "Moverme más"], ["alimentacion", "Comer con más conciencia"],
  ["tiempo", "Recuperar tiempo para mí"], ["emociones", "Entender mis emociones"], ["relaciones", "Mejorar mis relaciones"],
  ["proposito", "Encontrar claridad y propósito"],
] as const;

export const AREAS = [
  ["descanso", "Descanso y sueño"], ["mente", "Meditación y respiración"], ["nutricion", "Alimentación"],
  ["movimiento", "Movimiento"], ["emocional", "Mi interior"], ["digital", "Desconexión digital"],
] as const;

export const PREFERENCIAS = [
  ["audio", "Audios guiados"], ["lectura", "Lecturas breves"], ["video", "Vídeos"], ["escritura", "Ejercicios de escritura"], ["practico", "Ejercicios prácticos"],
] as const;

// «Lo que necesito hoy»
export const NECESIDADES = [
  { clave: "descansar", texto: "Necesito descansar", mensaje: "Descansar no es rendirse. Es darle a tu cuerpo lo que te está pidiendo." },
  { clave: "llorar", texto: "Necesito llorar", mensaje: "Llorar también es una forma de cuidarte. Aquí puedes hacerlo sin explicarte." },
  { clave: "escuchada", texto: "Necesito que me escuchen", mensaje: "Lo que sientes importa. Escríbelo tal como venga: este espacio es solo tuyo." },
  { clave: "claridad", texto: "Necesito claridad", mensaje: "Cuando todo se mezcla, ordenar ayuda. Empecemos por ponerle nombre." },
  { clave: "motivacion", texto: "Necesito recuperar mi motivación", mensaje: "La motivación suele llegar después del primer paso pequeño, no antes." },
  { clave: "dejar-de-pensar", texto: "Necesito dejar de pensar tanto", mensaje: "Tu mente no necesita resolverlo todo ahora. Vuelve al cuerpo un momento." },
  { clave: "conectar", texto: "Necesito conectar conmigo", mensaje: "Volver a ti empieza por una pregunta sencilla: ¿cómo estoy de verdad?" },
  { clave: "momento", texto: "Necesito un momento para mí", mensaje: "Este rato es tuyo. No tienes que ganártelo." },
] as const;
export type Necesidad = (typeof NECESIDADES)[number]["clave"];

/** Acciones propias (además de contenidos con la etiqueta necesito:<clave>) */
export const ACCIONES_NECESIDAD: Record<string, { texto: string; href: string }[]> = {
  descansar: [{ texto: "Registrar cómo dormí", href: "/bienestar/sueno" }],
  llorar: [{ texto: "Escribir lo que siento", href: "/bienestar/diario/nuevo?tipo=libre" }],
  escuchada: [{ texto: "Escribir en mi diario", href: "/bienestar/diario/nuevo?tipo=libre" }, { texto: "Escribir una carta", href: "/bienestar/diario/nuevo?tipo=carta" }],
  claridad: [{ texto: "Registrar una situación que me estresa", href: "/bienestar/diario/nuevo?tipo=estres" }],
  motivacion: [{ texto: "Escribir mi intención", href: "/bienestar/diario/nuevo?tipo=intencion" }],
  "dejar-de-pensar": [{ texto: "Moverme 10 minutos", href: "/bienestar/muevete" }],
  conectar: [{ texto: "Escribir una reflexión", href: "/bienestar/diario/nuevo?tipo=reflexion" }],
  momento: [{ texto: "Escribir mi gratitud", href: "/bienestar/diario/nuevo?tipo=gratitud" }],
};

export const EMOCIONES = ["Calma", "Alegría", "Gratitud", "Ilusión", "Cansancio", "Tristeza", "Ansiedad", "Frustración", "Soledad", "Agobio", "Enojo", "Confusión"];

export const ANIMOS = [
  { n: 1, texto: "Muy mal" }, { n: 2, texto: "Mal" }, { n: 3, texto: "Regular" }, { n: 4, texto: "Bien" }, { n: 5, texto: "Muy bien" },
];

export const TIPOS_DIARIO: Record<string, { nombre: string; guia: string }> = {
  libre: { nombre: "Escritura libre", guia: "Escribe lo que venga, sin corregir." },
  gratitud: { nombre: "Gratitud", guia: "Tres cosas de hoy que agradeces, por pequeñas que sean." },
  intencion: { nombre: "Intención", guia: "¿Cómo quieres estar contigo hoy? Una frase basta." },
  reflexion: { nombre: "Reflexión", guia: "¿Qué aprendiste hoy sobre ti?" },
  carta: { nombre: "Carta personal", guia: "Escribe a quien necesites, también a ti misma. No hace falta enviarla." },
  estres: { nombre: "Situación estresante", guia: "¿Qué pasó? ¿Qué sentiste? ¿Qué depende de ti y qué no? ¿Qué necesitas ahora?" },
};

/** Pregunta del día para el diario: nunca empezar en blanco. Rota cada día. */
export const PREGUNTAS_DIARIO = [
  "¿Qué te pesó hoy y qué te sostuvo?",
  "¿Qué necesitas y no te has permitido pedir?",
  "¿En qué momento de hoy te sentiste tú?",
  "¿Qué te dirías si fueras tu mejor amiga o amigo?",
  "¿Qué pequeña cosa salió bien hoy?",
  "¿Qué estás cargando que no te corresponde?",
  "¿Qué te gustaría soltar antes de dormir?",
  "¿Qué te dio energía hoy y qué te la quitó?",
  "¿A qué le dijiste que sí queriendo decir que no?",
  "¿Qué agradeces de tu cuerpo hoy?",
];
export const preguntaDelDia = (fecha: string) => PREGUNTAS_DIARIO[Number(fecha.replaceAll("-", "")) % PREGUNTAS_DIARIO.length];
