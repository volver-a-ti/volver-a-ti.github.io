// Prueba de «se está enfriando» (función «avisos»): quién entra en el aviso diario al Dr. Adam y qué dice.
// Uso: node pruebas/enfriamiento.mjs
import fs from "node:fs";
import path from "node:path";
const DIR = path.dirname(new URL(import.meta.url).pathname);
const src = fs.readFileSync(path.join(DIR, "../supabase/functions/avisos/index.ts"), "utf8");
const trozo = src.slice(src.indexOf("// ---------- enfriamiento: inicio"), src.indexOf("// ---------- enfriamiento: fin"));
const { planEnfriamiento, textoEnfriamiento } = new Function(trozo + "; return { planEnfriamiento, textoEnfriamiento };")();

let fallos = 0, pasos = 0;
const ok = (c, m) => { pasos++; if (c) console.log("  ok  " + m); else { fallos++; console.log("  FALLO  " + m); } };
const ahora = Date.UTC(2026, 11, 15, 15, 0, 0), dia = "2026-12-15";
const hace = d => new Date(ahora - d * 864e5).toISOString();
const personas = [
  { id: "ana", nombre: "Ana Prueba", ultima_visita: hace(6) },   // 6 días sin entrar
  { id: "bea", nombre: "Bea Prueba", ultima_visita: hace(1) },   // entra, pero con el ánimo bajo dos días
  { id: "cris", nombre: "Cris", ultima_visita: hace(2) },        // al día
  { id: "dani", nombre: "Dani Ruiz", ultima_visita: null },      // aún no ha entrado: no es «enfriarse»
  { id: "eva", nombre: "Eva", ultima_visita: hace(0) },          // un día bajo hace una semana: ya pasó
  { id: "fer", nombre: "Fer", ultima_visita: hace(4) }           // 4 días: todavía no
];
const bajos = [{ clienta_id: "bea", dia: "2026-12-12" }, { clienta_id: "bea", dia: "2026-12-14" }, { clienta_id: "eva", dia: "2026-12-08" }];
const L = planEnfriamiento(personas, bajos, ahora, dia);
ok(L.map(x => x.id).join() === "ana,bea", "se enfrían: quien lleva 5 días o más sin entrar y quien tiene el ánimo bajo (" + L.map(x => x.id).join(", ") + ")");
ok(L.find(x => x.id === "ana").tipo === "frio" && L.find(x => x.id === "ana").dia === hace(6).slice(0, 10), "los días sin entrar avisan una sola vez por racha");
ok(L.find(x => x.id === "bea").tipo === "frio-animo", "el ánimo bajo se avisa aparte");
ok(planEnfriamiento([{ id: "g", nombre: "G", ultima_visita: hace(0) }], [{ clienta_id: "g", dia: "2026-12-14" }], ahora, dia).length === 1, "un día difícil ayer basta");
let t = textoEnfriamiento([L[0]]);
ok(/^Ana: quizá le venga bien saber de ti/.test(t.cuerpo) && t.url === "/?acercarse=ana", "con una persona, el aviso abre su WhatsApp: " + t.cuerpo);
t = textoEnfriamiento(L);
ok(/^Ana y Bea: quizá les venga bien/.test(t.cuerpo) && t.url === "/?acercarse=todas", "con varias, abre «Mi día»: " + t.cuerpo);
ok(textoEnfriamiento([...L, L[0], L[1]]).cuerpo.startsWith("Ana, Bea y 2 personas más"), "con muchas, nombra dos y cuenta el resto");
ok(!/ánimo|difícil|días sin entrar|triste/i.test(textoEnfriamiento(L).cuerpo), "el aviso no dice el motivo (se ve en la pantalla bloqueada)");
ok(textoEnfriamiento([]) === null, "si nadie se enfría, no hay aviso");
console.log(`\n${pasos - fallos} de ${pasos} comprobaciones pasaron.`); process.exit(fallos ? 1 : 0);
