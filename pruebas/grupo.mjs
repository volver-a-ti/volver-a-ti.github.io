// Recorrido de AREVALO GROUP (/grupo): el centro de mando del Dr. Adam, con la base de datos simulada.
// Uso: node pruebas/grupo.mjs   → capturas en pruebas/capturas-grupo/
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const DIR = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.join(DIR, "capturas-grupo"); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const PUERTO = 8791, BASE = `http://localhost:${PUERTO}`;
const srv = spawn(process.execPath, [path.join(DIR, "servidor_simulado.mjs"), String(PUERTO)], { stdio: "inherit" });
await new Promise(r => setTimeout(r, 700));
const MOCK = fs.readFileSync(path.join(DIR, "supabase_simulado.js"), "utf8");
let fallos = 0, pasos = 0;
const ok = (c, m) => { pasos++; if (c) console.log("  ok  " + m); else { fallos++; console.log("  FALLO  " + m); } };
const esperar = ms => new Promise(r => setTimeout(r, ms));
const estado = async () => (await fetch(BASE + "/__estado")).json();
const hoy = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();

const browser = await chromium.launch();
const errores = [];
async function contexto(nombre, o) {
  const ctx = await browser.newContext(o);
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: "text/javascript", body: MOCK }));
  if (!process.env.FUENTES) await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on("pageerror", e => errores.push(`${nombre}: ${e.message}`));
  p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR/i.test(m.text())) errores.push(`${nombre}: ${m.text()}`); });
  p.on("dialog", d => d.accept());
  return p;
}
const foto = (p, n) => p.screenshot({ path: path.join(OUT, n + ".png"), fullPage: true });
async function entrar(p, email, pass) { await p.goto(BASE + "/grupo/"); await esperar(400); await p.fill("#fAuth [name=email]", email); await p.fill("#fAuth [name=pass]", pass); await p.click("#fAuth .btn"); await esperar(800); }

try {
  const adam = await contexto("Adam", { viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2, locale: "es-ES" });
  console.log("1. Entrar como el Dr. Adam");
  await entrar(adam, "adam@prueba.test", "clave-adam-123");
  let t = await adam.locator("#root").innerText();
  ok(t.includes("AREVALO GROUP") && t.includes("presidente"), "ve su centro de mando con el saludo");
  for (const n of ["Dr. Adam Arévalo", "Método Volver a Ti", "Arevalo Media", "Arevalo Mind", "Arevalo Experience"]) ok(t.includes(n), `ve la marca ${n}`);

  console.log("2. Crear contenido que alimenta a otras marcas");
  await adam.click('[data-nuevo="contenido"]'); await esperar(300);
  await adam.fill("#f [name=titulo]", "Reel: lo que nadie te dijo de volver a ti");
  await adam.selectOption("#f [name=marca]", "dr-adam");
  await adam.selectOption("#f [name=plataforma]", "Instagram");
  await adam.selectOption("#f [name=formato]", "Reel");
  await adam.selectOption("#f [name=estado]", "programado");
  await adam.fill("#f [name=fecha]", hoy);
  await adam.check('#tam input[value="volver-a-ti"]'); await adam.check('#tam input[value="mind"]');
  await adam.click("#f button.btn:not(.sec2)"); await esperar(700);
  let e = await estado();
  const c1 = e.DB.grupo_contenido[0];
  ok(c1 && c1.marca === "dr-adam" && c1.tambien_en.join() === "volver-a-ti,mind" && c1.fecha === hoy, "la pieza se guarda con su marca, fecha y las marcas que alimenta");
  t = await adam.locator("#root").innerText();
  ok(t.includes("Nace en Dr. Adam Arévalo"), "aparece en «La familia se alimenta»");
  ok((await adam.locator(".semana .chip").count()) === 1, "aparece en la semana");

  console.log("3. Tareas, metas y una idea sin fecha");
  await adam.click('[data-nuevo="tarea"]'); await esperar(300);
  await adam.fill("#f [name=titulo]", "Registrar el dominio de Arevalo Media"); await adam.selectOption("#f [name=marca]", "media"); await adam.fill("#f [name=fecha]", hoy); await adam.check("#f [name=alta]");
  await adam.click("#f button.btn:not(.sec2)"); await esperar(700);
  await adam.click('[data-nuevo="meta"]'); await esperar(300);
  await adam.fill("#f [name=titulo]", "Lanzar el primer programa de Arevalo Mind"); await adam.selectOption("#f [name=marca]", "mind"); await adam.fill("#f [name=fecha]", "2027-03-01");
  await adam.click("#f button.btn:not(.sec2)"); await esperar(700);
  await adam.click('[data-nuevo="contenido"]'); await esperar(300);
  await adam.fill("#f [name=titulo]", "Carrusel: 5 señales de que tu marca no comunica"); await adam.selectOption("#f [name=marca]", "media"); await adam.selectOption("#f [name=plataforma]", "LinkedIn");
  await adam.click("#f button.btn:not(.sec2)"); await esperar(700);
  t = await adam.locator("#root").innerText();
  ok(t.includes("Registrar el dominio de Arevalo Media") && /importante/i.test(t), "la tarea importante aparece en «Tu día»");
  ok(t.includes("Lanzar el primer programa") && /faltan \d+ días/.test(t), "la meta aparece con los días que faltan");
  await foto(adam, "01-inicio");

  console.log("4. Calendario y tablero de contenido");
  await adam.click('[data-ir="contenido"]'); await esperar(500);
  t = await adam.locator("#root").innerText();
  ok((await adam.locator(".cal .chip").count()) === 1 && t.includes("Carrusel: 5 señales"), "el calendario muestra la pieza con fecha y la idea sin fecha abajo");
  await foto(adam, "02-calendario");
  await adam.click("#mTab"); await esperar(400);
  ok((await adam.locator(".tablero .col").count()) === 6, "el tablero tiene las seis columnas de la idea a publicado");
  await adam.selectOption("#fm", "media"); await esperar(400);
  ok((await adam.locator(".tablero .pieza").count()) === 1, "el filtro por marca deja solo lo de Arevalo Media");
  await foto(adam, "03-tablero");

  console.log("5. Página de una marca, cuentas y Volver a Ti");
  await adam.click('.mchip[data-ir="marca/experience"]'); await esperar(500);
  await adam.click('[data-nuevo="cuenta|experience"]'); await esperar(300);
  await adam.selectOption("#f [name=plataforma]", "Instagram"); await adam.fill("#f [name=usuario]", "@arevaloexperience"); await adam.fill("#f [name=objetivo]", "3 reels por semana");
  await adam.click("#f button.btn:not(.sec2)"); await esperar(700);
  t = await adam.locator("#root").innerText();
  ok(t.includes("@arevaloexperience") && t.includes("3 reels por semana"), "la cuenta de Instagram de Arevalo Experience queda guardada");
  await foto(adam, "04-marca-experience");
  await adam.click('.mchip[data-ir="marca/volver-a-ti"]'); await esperar(500);
  t = await adam.locator("#root").innerText();
  ok(t.includes("Abrir mis Acompañamientos") && t.includes("Reel: lo que nadie te dijo"), "Volver a Ti enlaza al panel y recibe la pieza de la familia");
  await foto(adam, "05-marca-volver-a-ti");

  console.log("6. Marcar hecha y publicada");
  await adam.click('[data-ir="inicio"]'); await esperar(500);
  await adam.click("[data-hecha]"); await esperar(600);
  await adam.click("[data-publicar]"); await esperar(600);
  e = await estado();
  ok(e.DB.grupo_tareas[0].hecha && e.DB.grupo_contenido.find(x => x.titulo.startsWith("Reel")).estado === "publicado", "la tarea queda hecha y el reel publicado");

  console.log("7. En el móvil");
  const movil = await contexto("Adam móvil", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-ES" });
  await entrar(movil, "adam@prueba.test", "clave-adam-123");
  const ancho = await movil.evaluate(() => document.documentElement.scrollWidth);
  ok(ancho <= 392, "en el móvil no se sale de la pantalla");
  await foto(movil, "06-movil-inicio");

  console.log("8. Una clienta no puede entrar");
  await fetch(BASE + "/__insertar", { method: "POST", body: JSON.stringify({ usuario: { id: "cccccccc-0000-4000-8000-00000000000a", email: "ana@prueba.test", password: "clave-ana-123", nombre: "Ana" }, filas: { perfiles: [{ id: "cccccccc-0000-4000-8000-00000000000a", nombre: "Ana", email: "ana@prueba.test", estado: "activa" }] } }) });
  const ana = await contexto("Ana", { viewport: { width: 390, height: 844 }, locale: "es-ES" });
  await entrar(ana, "ana@prueba.test", "clave-ana-123");
  t = await ana.locator("#root").innerText();
  ok(t.includes("solo de la presidencia") && !t.includes("Arevalo Media"), "Ana ve que es un espacio privado y no ve ninguna marca");
} catch (err) { fallos++; console.error(err); }
ok(!errores.length, "sin errores en la consola" + (errores.length ? ": " + errores.join(" | ") : ""));
await browser.close(); srv.kill();
console.log(`\n${pasos - fallos}/${pasos} comprobaciones correctas`);
process.exit(fallos ? 1 : 0);
