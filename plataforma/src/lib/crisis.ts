// Detección prudente de señales de crisis en lo que ella escribe (diario, retos).
// Se ejecuta SOLO en su dispositivo: el texto no se envía a ningún servicio para analizarlo.
// No diagnostica: si hay una señal, muestra recursos de ayuda con calma. Es mejor un falso positivo amable
// que pasar por alto una señal. Las frases deben revisarse con profesionales antes de producción.

export type Señal = "suicidio" | "autolesion" | "violencia" | null;

const normalizar = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const PATRONES: [Exclude<Señal, null>, RegExp][] = [
  ["suicidio", /\b(suicid\w*|quitarme la vida|matarme|no quiero (seguir )?vivir|quiero morir(me)?|desaparecer para siempre|acabar con todo|mejor (estaria|estarian) (muerta|sin mi)|no vale la pena vivir)\b/],
  ["autolesion", /\b(hacerme dano|lastimarme|cortarme|me corto|me hago dano|autolesion\w*)\b/],
  ["violencia", /\b(me (pega|golpea|amenaza|maltrata|ahorca|empuja)|me pego|me golpeo|tengo miedo de (el|ella|mi pareja)|me obliga a|abuso de mi|me violo|violencia (domestica|de genero))\b/],
];

export function detectarSeñal(texto: string): Señal {
  const t = normalizar(texto);
  for (const [tipo, re] of PATRONES) if (re.test(t)) return tipo;
  return null;
}
