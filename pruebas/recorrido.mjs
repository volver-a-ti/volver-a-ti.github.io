// Recorridos de aceptación (1–9) con datos ficticios en un navegador sin pantalla (Chromium).
// Arranca el servidor simulado, usa cuentas ficticias (Ana, Bea, Cris) y la de Adam, y guarda capturas.
// Uso: node pruebas/recorrido.mjs   → capturas en pruebas/capturas/
// Lo que aquí se comprueba es la app real (index.html) contra una base de datos SIMULADA con las mismas reglas
// de privacidad. Instalar en un teléfono físico, avisos reales y correos reales quedan fuera: ver README.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const DIR = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.join(DIR, "capturas"); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const PUERTO = 8790, BASE = `http://localhost:${PUERTO}`;
const srv = spawn(process.execPath, [path.join(DIR, "servidor_simulado.mjs"), String(PUERTO)], { stdio: "inherit" });
await new Promise(r => setTimeout(r, 700));
const MOCK = fs.readFileSync(path.join(DIR, "supabase_simulado.js"), "utf8");

let fallos = 0, pasos = 0, t = "";
const ok = (c, m) => { pasos++; if (c) console.log("  ok  " + m); else { fallos++; console.log("  FALLO  " + m); if (process.env.DEPURAR) console.log("    ↳ texto en pantalla:\n" + String(t).slice(0, 3000).replace(/^/gm, "      ")); } };
const estado = async () => (await fetch(BASE + "/__estado")).json();
const opciones = o => fetch(BASE + "/__opciones", { method: "POST", body: JSON.stringify(o) });
const insertar = o => fetch(BASE + "/__insertar", { method: "POST", body: JSON.stringify(o) });
const esperar = ms => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const errores = [];
async function contexto(nombre, o) {
  const ctx = await browser.newContext({ ...o, permissions: ["microphone", "clipboard-read", "clipboard-write"] });
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: "text/javascript", body: MOCK }));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const page = await ctx.newPage();
  page.on("pageerror", e => errores.push(`${nombre}: ${e.message}`));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR|sin función|fallo simulado|^error$|^42501$/i.test(m.text())) errores.push(`${nombre}: ${m.text()}`); });
  page.on("dialog", d => d.accept());
  await page.addInitScript(() => { window.open = () => ({ close() {}, location: "" }); });
  return page;
}
const movil = (tz, w = 390) => ({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: tz, locale: "es-ES" });
const ana = await contexto("Ana", movil("America/Bogota"));
const bea = await contexto("Bea", movil("America/Mexico_City"));
const adam = await contexto("Adam", { viewport: { width: 1280, height: 900 }, timezoneId: "Europe/Madrid", locale: "es-ES" });
const foto = (p, n, full = true) => p.screenshot({ path: path.join(OUT, n + ".png"), fullPage: full });
const texto = p => p.locator("#root").innerText();
const dlg = p => p.locator("#dlg").innerText();
const cerrarDialogo = p => p.evaluate(() => document.getElementById("dlg").open && document.getElementById("dlg").close());
async function saltarTour(p) { await esperar(900); if (await p.locator("#tourSal").count()) await p.click("#tourSal"); await esperar(200); }
async function entrar(p, email, pass) { await p.goto(BASE + "/"); await esperar(300); await p.fill("#fAuth [name=email]", email); await p.fill("#fAuth [name=pass]", pass); await p.click("#fAuth .btn"); await esperar(900); }
async function salir(p) { await p.click("#cuenta"); await esperar(300); await p.click("#out"); await esperar(600); }
const pestaña = (p, t) => p.click(`.bnav [data-t="${t}"]`).then(() => esperar(450));
const fichaAdam = async id => { await adam.click('[data-v="panel"]'); await esperar(500); await adam.click(`.clienta[data-c="${id}"]`); await esperar(700); };
// Cinco pestañas por persona: «Prácticas» está dentro de «Su ruta»; «Enviar» y «Recordatorios», dentro de «Citas y envíos»
const GRUPO = { practicas: "ruta", enviar: "sesiones", recordatorios: "sesiones", notas: "resumen" };
const tabAdam = async t => { if (GRUPO[t]) { await adam.click(`[data-at="${GRUPO[t]}"]`); await esperar(400); } if (t !== "notas") await adam.locator(`[data-at="${t}"]`).last().click(); await esperar(500); };
const localInput = (d, tz) => new Intl.DateTimeFormat("sv-SE", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(d).replace(" ", "T");
const horaEn = (d, tz) => new Intl.DateTimeFormat("es", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(d);
const idDe = async email => (await estado()).USERS.find(u => u.email === email).id;

try {
  // ───────────────────────────────────────────────────────────────
  console.log("1. Registro sin WhatsApp → pendiente → activación → primer acceso");
  await ana.goto(BASE + "/crear-mi-espacio"); await esperar(900);
  ok(/\?nueva/.test(ana.url()) && await ana.locator("#fAuth [name=nombre]").count() === 1, "el enlace directo /crear-mi-espacio abre el formulario «Crear mi espacio»");
  t = await texto(ana);
  ok(/WhatsApp \(opcional\)/i.test(t), "el WhatsApp aparece como opcional");
  ok(/Tu privacidad/i.test(t) && /Ver detalles/i.test(t), "resumen de privacidad en tres líneas con «Ver detalles»");
  await foto(ana, "01-crear-mi-espacio");
  await ana.fill("[name=nombre]", "Ana Prueba"); await ana.fill("#fAuth [name=email]", "ana@prueba.test"); await ana.fill("#fAuth [name=pass]", "clave-prueba-1");
  await ana.click("#fAuth .btn"); await esperar(900);
  t = await texto(ana);
  ok(t.includes("Tu cuenta ya está creada. Tu espacio está pendiente de activación."), "ve «Tu cuenta ya está creada. Tu espacio está pendiente de activación.»");
  ok(/Cómo sabrás que ya puedes entrar/i.test(t) && /app\.dradamarevalo\.com/i.test(t), "explica cómo sabrá que ya puede entrar, con el dominio correcto");
  ok(!/te escribirá por WhatsApp/i.test(t) && !/en menos de|horas/i.test(t), "no promete WhatsApp ni plazos que no están configurados");
  await foto(ana, "02-pendiente-de-activacion");
  await salir(ana).catch(async () => { await ana.click("#out"); await esperar(500); });
  await entrar(ana, "ana@prueba.test", "clave-prueba-1");
  ok((await texto(ana)).includes("pendiente de activación"), "puede volver a entrar con correo y contraseña y consultar el estado");
  const anaId = await idDe("ana@prueba.test");

  await entrar(adam, "adam@prueba.test", "clave-adam-123");
  t = await texto(adam);
  ok(/espera que actives su espacio/i.test(t) && /sin WhatsApp/i.test(t), "«Mi día» muestra la solicitud y que no dejó WhatsApp");
  await adam.click("[data-activar]"); await esperar(800); await cerrarDialogo(adam); await esperar(300);
  ok((await estado()).DB.perfiles.find(p => p.id === anaId).estado === "activa", "el Dr. Adam activa su espacio personalmente");
  await fichaAdam(anaId);
  await adam.fill("#fNotaBien [name=t]", "Ana, me alegra que hayas dado este paso. Aquí iremos a tu ritmo."); await adam.click("#fNotaBien .btn"); await esperar(500);
  await ana.click("#re"); await esperar(1000); await saltarTour(ana);
  t = await texto(ana);
  ok(/Qué bueno verte, Ana/i.test(t) && !/Bienvenida, Ana/i.test(t), "saludo «Qué bueno verte, Ana»");
  ok(/Tu siguiente paso/i.test(t) && /Volver a ti empieza aquí/i.test(t), "estado vacío: bienvenida breve y lectura inicial");
  ok(/Una nota personal del Dr. Adam, para ti/i.test(t) && /iremos a tu ritmo/i.test(t), "la nota personal se distingue de la bienvenida general");
  ok(t.includes("¿qué te gustaría que fuera distinta?") && /Solo para mí/.test(t), "pregunta inicial opcional, privada por defecto");
  ok(/Todavía no hay una próxima sesión confirmada/i.test(t), "sin cita: estado breve, sin inventar ninguna");
  const nav = await ana.$$eval(".bnav [data-t]", bs => bs.map(b => b.innerText.replace(/\s+/g, " ").trim()));
  ok(nav.join("|") === "Hoy|Mi proceso|Diario|Mensajes|Biblioteca", "navegación de cinco destinos: " + nav.join(", "));
  ok(await ana.locator("header #cuenta, .top #cuenta").count() === 1, "«Mi cuenta» está en la cabecera");
  await foto(ana, "03-hoy-primer-dia");
  await ana.click('[data-mood="4"]'); await esperar(500); await ana.fill("#palabra", "tranquila"); await ana.locator("#palabra").blur(); await esperar(700);
  t = await texto(ana);
  ok(/El Dr. Adam verá la carita que elijas y la palabra/i.test(t) && /Bien/.test(t) && /✓/.test(await ana.locator("#animoOk").innerText()), "ánimo: etiquetas, aviso de quién lo ve y confirmación discreta");

  // ───────────────────────────────────────────────────────────────
  console.log("2. Acuerdo y práctica tras la sesión → Hoy → pedir adaptación → el Dr. Adam la recibe");
  await adam.click('[data-v="ajustes"]'); await esperar(400);
  await adam.fill("#fAj [name=pz]", "Respondo de lunes a viernes, normalmente en menos de 24 horas."); await adam.click("#fAj .btn"); await esperar(400);
  await fichaAdam(anaId); await tabAdam("seguimiento");
  t = await texto(adam);
  ok(/Qué trabajamos/i.test(t) && /Qué puede hacer esta semana/i.test(t) && /Próximo encuentro/i.test(t), "«Tras la sesión» reúne todo en una sola vista");
  await adam.fill("#fSeg [name=tema]", "La conversación que estoy evitando");
  await adam.fill("#fSeg [name=trabajamos]", "Lo que sientes antes de hablar con tu hermana y lo que te frena.");
  await adam.fill("#fSeg [name=acuerdo]", "Esta semana vas a decir un «no» pequeño, sin justificarte.");
  await adam.fill("#fSeg [name=nota]", "Te lo propongo porque hoy vimos cuánto te cuesta elegirte.");
  await adam.selectOption("#fSeg [name=pr]", "nueva"); await esperar(200);
  await adam.fill("#fSeg [name=prTit]", "Un «no» pequeño"); await adam.fill("#fSeg [name=prDur]", "5 min");
  await adam.fill("#fSeg [name=prPq]", "Para que notes qué sientes cuando te eliges.");
  await adam.fill("#fSeg [name=prDes]", "Elige una situación sencilla y responde con calma: «Ahora no puedo».");
  await adam.fill("#fSeg [name=prCu]", "Cuando alguien te pida algo que no te apetece");
  await adam.fill("#fSeg [name=retomar]", "Cómo te sentiste después de decir que no.");
  const en7 = new Date(Date.now() + 7 * 864e5);
  await adam.check("#fSeg [name=pon]"); await esperar(200);
  await adam.fill("#fSeg [name=pxF]", localInput(en7, "Europe/Madrid").slice(0, 11) + "18:00");
  await adam.selectOption("#fSeg [name=pxZ]", "Europe/Madrid");
  await adam.fill("#fSeg [name=pxL]", "Zoom"); await adam.fill("#fSeg [name=pxU]", "https://zoom.us/j/123456");
  await adam.click("#segPrev"); await esperar(400);
  t = await dlg(adam);
  ok(/Lo que acordamos/i.test(t) && /Empezar mi práctica/.test(t) && /18:00/.test(t), "la vista previa muestra lo que verá ella");
  await cerrarDialogo(adam);
  await foto(adam, "04-panel-tras-la-sesion");
  await adam.locator("#segPub").dblclick(); await esperar(1300); await cerrarDialogo(adam);
  let E = await estado();
  const seg = E.DB.seguimientos.filter(s => s.clienta_id === anaId);
  ok(seg.length === 1 && seg[0].trabajamos && seg[0].retomar, "doble toque en Publicar: un solo acuerdo, con «qué trabajamos» y «qué retomar»");
  const prA = E.DB.practicas.filter(p => p.clienta_id === anaId);
  ok(prA.length === 1 && prA[0].para_que && prA[0].cuando, "una sola práctica, con para qué y cuándo");
  const cita = E.DB.sesiones.find(s => s.clienta_id === anaId);
  ok(cita && cita.zona === "Europe/Madrid" && horaEn(new Date(cita.fecha), "Europe/Madrid") === "18:00", "la cita se guarda con su zona horaria (18:00 en Madrid)");

  await ana.reload(); await esperar(1100); await cerrarDialogo(ana);
  t = await texto(ana);
  ok(/Tu siguiente paso · Lo que acordamos/i.test(t) && /La conversación que estoy evitando/.test(t) && /elegirte/.test(t), "Hoy: «Tu siguiente paso» con el acuerdo y la explicación del Dr. Adam");
  ok(await ana.locator(".paso1 .btn.light").count() === 1 && /Empezar mi práctica/.test(await ana.locator(".paso1 .btn.light").innerText()) && /5 min/.test(t), "un solo botón principal «Empezar mi práctica» y la duración");
  await foto(ana, "05-hoy-tu-siguiente-paso");
  await ana.click(".paso1 .btn.light"); await esperar(400);
  t = await dlg(ana);
  ok(/Para qué la elegimos/i.test(t) && /Cómo hacerla/i.test(t) && /Cuándo probarla/i.test(t) && /◷ 5 min/.test(t), "la práctica explica para qué, cómo, cuánto dura y cuándo");
  ok(/La hice/.test(t) && /Quiero adaptarla/.test(t) && /Quiero hablar de esto/.test(t) && /El Dr. Adam verá la opción que elijas/.test(t), "tres respuestas y aviso de que el Dr. Adam las ve");
  await ana.click('#dlg [data-rp="adaptar"]'); await esperar(200);
  await ana.fill("#fRp [name=t]", "Por la mañana no tengo un momento tranquilo. ¿Puede ser por la noche?");
  await foto(ana, "06-practica-pedir-adaptacion", false);
  await ana.locator("#fRp .btn").dblclick(); await esperar(900);
  E = await estado();
  ok(E.DB.respuestas_practica.filter(r => r.clienta_id === anaId && r.tipo === "adaptar").length === 1, "la petición de adaptar se guarda una sola vez");
  await adam.click('[data-v="panel"]'); await esperar(600);
  await fichaAdam(anaId);
  t = await texto(adam);
  ok(/Respuestas a sus prácticas/i.test(t) && /por la noche/.test(t), "el Dr. Adam la recibe en la ficha de Ana");
  await adam.click("[data-adaptar]"); await esperar(400);
  await adam.fill("#fAdap [name=cu]", "Por la noche, antes de dormir"); await adam.click("#fAdap .btn"); await esperar(900); await cerrarDialogo(adam);
  E = await estado();
  const adapt = E.DB.practicas.find(p => p.clienta_id === anaId && p.adapta_de === prA[0].id);
  ok(adapt && E.DB.practicas.some(p => p.id === prA[0].id) && E.DB.respuestas_practica.find(r => r.clienta_id === anaId).atendida, "la versión adaptada se crea y la original se conserva");
  await ana.reload(); await esperar(1000); await cerrarDialogo(ana);
  await ana.click(".paso1 .btn.light"); await esperar(400); t = await dlg(ana);
  ok(/Versión adaptada de «Un «no» pequeño»/.test(t) && /Por la noche/.test(t) && /Lo que le has dicho/i.test(t), "ella ve la versión adaptada, el enlace a la original y lo que respondió");
  await cerrarDialogo(ana);

  // ───────────────────────────────────────────────────────────────
  console.log("3. Cita en otra zona horaria con enlace");
  t = await texto(ana);
  const horaBogota = horaEn(new Date(cita.fecha), "America/Bogota");
  ok(t.includes(horaBogota) && /En tu hora local/.test(t) && /Para el Dr. Adam serán las 18:00 \(Madrid\)/.test(t), `en Bogotá ve las ${horaBogota}, su hora local, y la de Madrid`);
  ok(/Abrir el enlace de Zoom/.test(t), "con el enlace de Zoom");
  await bea.goto(BASE + "/?nueva"); await bea.fill("[name=nombre]", "Bea Prueba"); await bea.fill("#fAuth [name=email]", "bea@prueba.test"); await bea.fill("#fAuth [name=pass]", "clave-prueba-1"); await bea.click("#fAuth .btn"); await esperar(800);
  const beaId = await idDe("bea@prueba.test");
  await adam.click('[data-v="panel"]'); await esperar(500); await adam.click("[data-activar]"); await esperar(700); await cerrarDialogo(adam);
  await fichaAdam(beaId); await tabAdam("sesiones");
  const en3 = new Date(Date.now() + 3 * 864e5);
  await adam.fill("#fSes [name=f]", localInput(en3, "Europe/Madrid").slice(0, 11) + "17:30");
  if (await adam.locator("#fSes [name=z]").count()) await adam.selectOption("#fSes [name=z]", "Europe/Madrid");
  await adam.fill("#fSes [name=u]", "https://meet.google.com/abc-defg-hij"); await adam.click("#fSes .btn"); await esperar(800); await cerrarDialogo(adam);
  await bea.click("#re"); await esperar(1000); await saltarTour(bea);
  E = await estado(); const citaBea = E.DB.sesiones.find(s => s.clienta_id === beaId);
  t = await texto(bea);
  ok(t.includes(horaEn(new Date(citaBea.fecha), "America/Mexico_City")) && /Abrir el enlace de la sesión/.test(t), `en Ciudad de México ve las ${horaEn(new Date(citaBea.fecha), "America/Mexico_City")} con su enlace`);
  ok(!/Ana Prueba|conversación que estoy evitando/i.test(t), "Bea no ve nada de Ana");
  await foto(bea, "07-hoy-cita-en-su-hora");

  // ───────────────────────────────────────────────────────────────
  console.log("4. Lectura → diario; privado invisible para el Dr. Adam y para otras personas");
  await pestaña(ana, "biblioteca"); t = await texto(ana);
  ok(/Lectura · 1 min/.test(t), "etiquetas simples: «Lectura · 1 min»");
  await ana.locator("[data-mat]", { hasText: "La culpa que no es tuya" }).first().click(); await esperar(400);
  await ana.click("#dlg [data-sobre]"); await esperar(700);
  ok(await ana.locator("#fNota [name=ti]").inputValue() === "Sobre «La culpa que no es tuya»", "abre el diario con el título preparado");
  ok(await ana.evaluate(() => document.activeElement?.name === "t"), "el cursor queda listo para escribir");
  ok(await ana.locator("#fNota [name=v][value=yo]").isChecked() && /Guardar solo para mí/.test(await ana.locator("#bNota").innerText()), "«Solo para mí» por defecto y el botón lo dice");
  await ana.fill("#fNota [name=t]", "Me pesa la culpa con mi madre. (privada)"); await ana.click("#bNota"); await esperar(700);
  await ana.fill("#fNota [name=t]", "Quiero contarte que pude decir que no. (compartida)"); await ana.check("#fNota [name=v][value=adam]");
  ok(/Guardar y compartir con el Dr. Adam/.test(await ana.locator("#bNota").innerText()), "al elegir compartir, el botón cambia");
  await ana.click("#bNota"); await esperar(700);
  await foto(ana, "08-diario");
  await fichaAdam(anaId); t = await texto(adam);
  await tabAdam("notas"); t += await texto(adam);
  ok(/pude decir que no/.test(t) && !/\(privada\)/.test(t), "el Dr. Adam ve la nota compartida y NO la privada");
  const notasVistas = async p => p.evaluate(async () => (await sb.from("notas").select("texto")).data?.map(n => n.texto) || []);
  ok(!(await notasVistas(adam)).some(x => /privada/.test(x)), "comprobado en la base de datos: la cuenta del Dr. Adam no puede leer «Solo para mí»");
  ok((await notasVistas(bea)).length === 0, "Bea no puede leer ninguna nota de Ana");

  // ───────────────────────────────────────────────────────────────
  console.log("5. Borrador: se recupera tras salir sin querer y queda protegido al cambiar de cuenta");
  await pestaña(ana, "diario");
  await ana.fill("#fNota [name=ti]", "Borrador de prueba"); await ana.fill("#fNota [name=t]", "Esto lo estaba escribiendo cuando se cerró la app. BORRADOR-SECRETO"); await esperar(900);
  await ana.reload(); await esperar(1200); await cerrarDialogo(ana); await pestaña(ana, "diario"); await esperar(600);
  ok(/BORRADOR-SECRETO/.test(await ana.locator("#fNota [name=t]").inputValue()) && /Recuperamos tu borrador/.test(await texto(ana)), "al volver, el borrador está ahí");
  ok(!(await ana.evaluate(() => JSON.stringify(localStorage))).includes("BORRADOR-SECRETO"), "el borrador se guarda cifrado en el dispositivo (no legible)");
  await pestaña(ana, "biblioteca");
  await ana.locator("[data-mat]", { hasText: "Respirar cuando todo pesa" }).first().click(); await esperar(400); await ana.click("#dlg [data-sobre]"); await esperar(700);
  ok(/BORRADOR-SECRETO/.test(await ana.locator("#fNota [name=t]").inputValue()) && /no lo he sustituido/.test(await texto(ana)), "venir de una lectura no sustituye un borrador que ya existía");
  await salir(ana);
  await entrar(ana, "bea@prueba.test", "clave-prueba-1"); await saltarTour(ana); await cerrarDialogo(ana); await pestaña(ana, "diario"); await esperar(500);
  ok(!/BORRADOR-SECRETO/.test(await ana.locator("#fNota [name=t]").inputValue()) && !/BORRADOR-SECRETO/.test(await texto(ana)), "en el mismo teléfono, otra cuenta no ve el borrador");
  await salir(ana);
  await entrar(ana, "ana@prueba.test", "clave-prueba-1"); await cerrarDialogo(ana); await pestaña(ana, "diario"); await esperar(600);
  ok(/BORRADOR-SECRETO/.test(await ana.locator("#fNota [name=t]").inputValue()), "al volver a su cuenta, Ana recupera su borrador");
  await ana.click("#borrDesc"); await esperar(300);

  // ───────────────────────────────────────────────────────────────
  console.log("6. Mensajes: una sola vez, respuesta en el mismo lugar, fallo y reintento sin perder texto");
  await ana.click("#sos"); await esperar(500);
  t = await texto(ana);
  ok(/No es una conversación en directo/.test(t) && /lunes a viernes/.test(t), "«Escribirle a Adam» abre Mensajes, explica que no es en directo y muestra el horario configurado");
  ok(!/emergencia|911|crisis/i.test(t), "sin lenguaje de emergencias");
  ok(await ana.evaluate(() => document.activeElement?.name === "t"), "el cursor queda en el mensaje");
  await ana.fill("#fMsg [name=t]", "Dr. Adam, ¿podemos hablar de mi madre el jueves?");
  await ana.locator("#bMsg").dblclick(); await esperar(900);
  E = await estado();
  ok(E.DB.mensajes.filter(m => m.clienta_id === anaId && m.de === "ella").length === 1, "doble toque en Enviar: un solo mensaje");
  t = await texto(ana);
  ok(/Enviado a las/.test(t) && /podemos hablar de mi madre/.test(t), "confirma el envío y el mensaje aparece en la conversación");
  ok(!/\(privada\)/.test(t), "las notas privadas nunca aparecen en Mensajes");
  await opciones({ fallarUnaVez: "mensajes" });
  await ana.fill("#fMsg [name=t]", "Este mensaje fallará la primera vez");
  await ana.click("#bMsg"); await esperar(800);
  ok(/No se pudo enviar/.test(await texto(ana)) && await ana.locator("#fMsg [name=t]").inputValue() === "Este mensaje fallará la primera vez" && /Reintentar/.test(await ana.locator("#bMsg").innerText()), "si falla, el texto sigue ahí y aparece «Reintentar»");
  await foto(ana, "09-mensaje-fallo-reintentar", false);
  await ana.click("#bMsg"); await esperar(900);
  E = await estado();
  ok(E.DB.mensajes.filter(m => m.clienta_id === anaId && m.de === "ella").length === 2, "al reintentar se envía una sola vez");
  await adam.click('[data-v="dia"]'); await esperar(600); t = await texto(adam);
  ok(/Te escribió 2 mensajes/i.test(t) && /fallará la primera vez/.test(t), "«Mi día» avisa de los mensajes nuevos");
  await fichaAdam(anaId); await tabAdam("mensajes");
  await adam.fill("#fRespMsg [name=t]", "Claro, Ana. Lo vemos el jueves con calma."); await adam.locator("#fRespMsg .btn").dblclick(); await esperar(900);
  E = await estado(); ok(E.DB.mensajes.filter(m => m.clienta_id === anaId && m.de === "adam").length === 1, "la respuesta del Dr. Adam se guarda una vez");
  await foto(adam, "10-panel-mensajes");
  await ana.reload(); await esperar(1100); await cerrarDialogo(ana); await pestaña(ana, "mensajes");
  t = await texto(ana);
  ok(/Lo vemos el jueves/.test(t) && /Dr\. Adam/.test(t), "ella ve la respuesta en la misma conversación, con remitente");
  await ana.click("#vozGo"); await esperar(1800); await ana.click("#vozStop"); await esperar(600);
  ok(await ana.locator("#vozUI audio").count() === 1 && await ana.locator("#vozRep").count() === 1, "audio: se escucha antes de enviar y se puede descartar");
  await ana.click("#vozEnv"); await esperar(900);
  E = await estado(); const aud = E.DB.mensajes.find(m => m.clienta_id === anaId && m.audio);
  ok(aud && aud.audio_seg >= 1 && aud.audio.startsWith(anaId + "/voz/"), "el audio llega a Mensajes con su duración");
  await foto(ana, "11-mensajes");

  // ───────────────────────────────────────────────────────────────
  console.log("7. Cuenta con semanas de historial: acuerdos pasados, lectura recomendada y palabra del ánimo");
  const crisId = "cccccccc-0000-4000-8000-00000000000c"; const dia = n => new Date(Date.now() - n * 864e5).toISOString();
  const pdf = E.DB.materiales.find(m => m.titulo === "Guía de límites (PDF)");
  await insertar({ usuario: { id: crisId, email: "cris@prueba.test", password: "clave-prueba-1", confirmado: true },
    filas: {
      perfiles: [{ id: crisId, nombre: "Cris Prueba", email: "cris@prueba.test", estado: "activa", creado: dia(40), bienvenida: {} }],
      practicas: [{ id: "dddddddd-0000-4000-8000-0000000000c1", clienta_id: crisId, titulo: "Carta a mi madre", tipo: "tarea", activa: false, creado: dia(35) },
                  { id: "dddddddd-0000-4000-8000-0000000000c2", clienta_id: crisId, titulo: "Pausa de tres respiraciones", tipo: "respiracion", duracion: "2 min", para_que: "Para volver a ti antes de responder.", activa: true, creado: dia(14) }],
      seguimientos: [{ clienta_id: crisId, tema: "Mi madre y yo", trabajamos: "Lo que heredaste de tu madre.", acuerdo: "Escribir una carta que no vas a enviar.", practica_id: "dddddddd-0000-4000-8000-0000000000c1", publicado: dia(35) },
                     { clienta_id: crisId, tema: "Responder sin prisa", acuerdo: "Antes de contestar, tres respiraciones.", retomar: "Qué notaste en el cuerpo.", practica_id: "dddddddd-0000-4000-8000-0000000000c2", publicado: dia(14) }],
      animo: [{ clienta_id: crisId, dia: dia(20).slice(0, 10), nivel: 2, palabra: "agotada" }, { clienta_id: crisId, dia: dia(9).slice(0, 10), nivel: 4, palabra: "ligera" }],
      recomendaciones: [{ clienta_id: crisId, material_id: pdf.id, practica_id: "dddddddd-0000-4000-8000-0000000000c2", nota: "Léela antes de nuestra próxima sesión." }],
      push_subs: [] } });
  const cris = await contexto("Cris", movil("Europe/Madrid"));
  await cris.addInitScript(id => { localStorage.setItem("vat_tour_" + id, "1"); localStorage.setItem("vat_p0_" + id, "1"); }, crisId);
  await entrar(cris, "cris@prueba.test", "clave-prueba-1"); await cerrarDialogo(cris);
  t = await texto(cris);
  ok(/Responder sin prisa/.test(t) && /Pausa de tres respiraciones/.test(t), "Hoy recupera el último acuerdo y su práctica");
  ok(/Qué bueno verte de nuevo/.test(t), "al volver tras días sin entrar, un recibimiento sin reproches");
  ok(/Para ti esta semana/i.test(t) && /Guía de límites/.test(t), "«Para ti esta semana» muestra la lectura que eligió el Dr. Adam");
  await pestaña(cris, "proceso"); await cris.$$eval("details.acuerdo", ds => ds.forEach(d => d.open = true)); t = await texto(cris);
  ok(/Mi madre y yo/.test(t) && /Responder sin prisa/.test(t), "Mi proceso conserva los acuerdos anteriores");
  ok(/Qué trabajamos/i.test(t) || /Qué acordamos probar/i.test(t), "cada tema se abre con «Qué trabajamos / Qué acordamos probar / Qué quiero retomar»");
  ok(/Carta a mi madre/.test(t), "la práctica anterior sigue en el historial");
  await cris.click(`[data-adia="${dia(9).slice(0, 10)}"]`); await esperar(500);
  t = await texto(cris);
  ok(/tu palabra: «ligera»/.test(t), "tocar un día del ánimo recupera la palabra que escribió");
  ok(/Las que están en blanco son días en los que no lo anotaste/.test(t) && !/%/.test(t), "explica los días vacíos, sin porcentajes ni rachas");
  await foto(cris, "12-mi-proceso-historial");
  await pestaña(cris, "biblioteca"); t = await texto(cris);
  ok(/Para ti esta semana/i.test(t) && /Léela antes/.test(t), "Biblioteca: «Para ti esta semana» con la nota del Dr. Adam, y el resto del catálogo abajo");
  const abre = await cris.evaluate(async n => !!(await sb.storage.from("recursos").createSignedUrl(n, 60)).data?.signedUrl, pdf.archivo);
  const abreBea = await bea.evaluate(async n => !!(await sb.storage.from("recursos").createSignedUrl(n, 60)).data?.signedUrl, pdf.archivo);
  ok(abre && !abreBea, "el PDF recomendado lo abre Cris y no otra persona");

  // ───────────────────────────────────────────────────────────────
  console.log("8. Móvil pequeño con teclado abierto y texto ampliado");
  for (const [w, zoom] of [[320, 1], [360, 1.5], [390, 2]]) {
    const p = await contexto(`Ana${w}`, movil("America/Bogota", w));
    await p.addInitScript(id => localStorage.setItem("vat_tour_" + id, "1"), anaId);
    await entrar(p, "ana@prueba.test", "clave-prueba-1"); await cerrarDialogo(p);
    await p.addStyleTag({ content: `html{font-size:${100 * zoom}%}` }); await esperar(300);
    for (const tab of ["hoy", "proceso", "diario", "mensajes", "biblioteca"]) {
      await pestaña(p, tab);
      const ancho = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (ancho > 1) ok(false, `${w}px, texto al ${zoom * 100}%: «${tab}» se sale de la pantalla (${ancho}px)`);
    }
    ok(true, `${w}px, texto al ${zoom * 100}%: ninguna pestaña se sale de la pantalla`);
    const cortes = await p.$$eval(".bnav button", bs => bs.filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.innerText));
    ok(cortes.length === 0, `${w}px: los cinco nombres de la barra se leen enteros${cortes.length ? " (cortados: " + cortes.join(", ") + ")" : ""}`);
    await pestaña(p, "mensajes"); await p.focus("#fMsg [name=t]"); await esperar(500);
    ok(await p.evaluate(() => document.body.classList.contains("teclado") && getComputedStyle(document.querySelector(".bnav")).display === "none"), `${w}px: con el teclado abierto la barra inferior se oculta y no tapa el campo`);
    await p.evaluate(() => document.activeElement.blur()); await esperar(300);
    await p.click("#cuenta"); await esperar(400); await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await esperar(300);
    const libre = await p.evaluate(() => { const o = document.getElementById("out").getBoundingClientRect(), n = document.querySelector(".bnav").getBoundingClientRect(); return o.bottom <= n.top + 1; });
    ok(libre, `${w}px: la barra inferior no tapa el último botón de la página`);
    await foto(p, `13-movil-${w}px-texto-${zoom * 100}`, false);
    await p.context().close();
  }

  // ───────────────────────────────────────────────────────────────
  console.log("9. Guías de iPhone y Android, copiar enlace y recuperar acceso");
  await salir(ana);
  await ana.click("#btnInstLogin"); await esperar(400);
  t = await dlg(ana);
  ok(/Abre esta misma página en Safari/.test(t) && /app\.dradamarevalo\.com/.test(t), "guía iPhone: «Abre esta misma página en Safari» y el dominio correcto");
  await foto(ana, "14-guia-iphone", false);
  await ana.click('[data-gpl="android"]'); await esperar(300); t = await dlg(ana);
  ok(/Abre esta misma página en Chrome/.test(t) && /Instalar app/.test(t), "guía Android separada, con Chrome");
  await ana.locator("#dlg [data-copiar]").first().click(); await esperar(400);
  ok(/Enlace copiado: app\.dradamarevalo\.com/.test(await dlg(ana)) && (await ana.evaluate(() => navigator.clipboard.readText())) === "https://app.dradamarevalo.com/", "«Copiar enlace de la app» copia el enlace correcto y lo confirma");
  await cerrarDialogo(ana);
  const html = fs.readFileSync(path.join(DIR, "..", "index.html"), "utf8") + fs.readFileSync(path.join(DIR, "..", "manifest.webmanifest"), "utf8");
  ok(!/volver-a-ti\.github\.io/.test(html), "ninguna pantalla ni el icono instalado apuntan a volver-a-ti.github.io");
  ok(JSON.parse(fs.readFileSync(path.join(DIR, "..", "manifest.webmanifest"), "utf8")).start_url === "/", "el icono instalado abre la app en su propio dominio");
  await ana.click("#olvido"); await esperar(300);
  ok(/Recupera tu acceso/.test(await texto(ana)), "pantalla «Recupera tu acceso»");
  await ana.fill("#fRec [name=email]", "nadie@prueba.test"); await ana.click("#fRec .btn"); await esperar(500);
  const tNo = await texto(ana);
  ok(/Si hay una cuenta asociada a este correo, recibirás un enlace/.test(tNo), "confirmación neutral (no revela si el correo existe)");
  ok(/no recuerdas qué correo usaste\?/i.test(tNo), "ayuda si no recuerda el correo");
  E = await estado();
  ok(E.OPCIONES.correos.some(c => c.a === "nadie@prueba.test" && c.redirectTo === "https://app.dradamarevalo.com/"), "el enlace del correo vuelve a app.dradamarevalo.com");

  // ───────────────────────────────────────────────────────────────
  console.log("10. Plantillas, audio de bienvenida de un tema, cita de mañana, resumen del mes y página del programa");
  await adam.click('[data-v="contenidos"]'); await esperar(500); await adam.click('[data-cv="plantillas"]'); await esperar(500);
  t = await texto(adam);
  ok(/Tus plantillas de práctica/i.test(t) && /Tus plantillas de tema/i.test(t) && /Un «no» pequeño/.test(t), "pestaña «Plantillas»: prácticas y temas (las prácticas de las plantillas de tema ya están)");
  await adam.fill("#fPlPr [name=t]", "Respiración 4-7-8"); await adam.selectOption("#fPlPr [name=tipo]", "respiracion"); await adam.fill("#fPlPr [name=du]", "5 min");
  await adam.fill("#fPlPr [name=pq]", "Para que tu cuerpo encuentre calma, {nombre}."); await adam.click("#fPlPr .btn"); await esperar(600);
  E = await estado(); const plR = E.DB.plantillas_practica.find(x => x.titulo === "Respiración 4-7-8");
  ok(plR && plR.para_que.includes("{nombre}"), "el Dr. Adam crea una plantilla de práctica");
  await foto(adam, "16-plantillas");
  await fichaAdam(anaId); await tabAdam("practicas");
  await adam.click(`[data-plasig="${plR.id}"]`); await esperar(400);
  ok(/Para que tu cuerpo encuentre calma, Ana\./.test(await adam.inputValue("#fPlA [name=pq]")), "al asignarla con un toque, {nombre} se cambia por su nombre");
  await adam.click("#fPlA .btn"); await esperar(800);
  E = await estado();
  ok(E.DB.practicas.some(p => p.clienta_id === anaId && p.titulo === "Respiración 4-7-8" && p.tipo === "respiracion") && E.DB.plantillas_practica.find(x => x.id === plR.id).usos === 1, "la práctica se asigna y la plantilla sube entre las más usadas");
  await tabAdam("seguimiento");
  ok(await adam.locator("[data-plrap]").count() > 0 && await adam.locator('#fSeg [name=pr] option[value^="pl:"]').count() > 0, "«Tras la sesión» ofrece las plantillas más usadas con un toque y las prácticas de plantilla");
  await adam.selectOption("#fSeg [name=pr]", "pl:" + plR.id); await esperar(300);
  ok((await adam.inputValue("#fSeg [name=prTit]")) === "Respiración 4-7-8" && (await adam.inputValue("#fSeg [name=pr]")) === "nueva", "elegir una práctica de plantilla la copia para personalizarla");
  await adam.click("#segNuevo"); await esperar(400);

  // Audio de bienvenida de un tema nuevo
  await tabAdam("ruta");
  await adam.fill("#fTema [name=t]", "Volver a confiar en mí"); await adam.click("#fTema .btn"); await esperar(700);
  E = await estado(); const temaN = E.DB.temas.find(x => x.clienta_id === anaId && x.titulo === "Volver a confiar en mí");
  await adam.click(`[data-tau="${temaN.id}"]`); await esperar(400);
  ok(/Audio de bienvenida/i.test(await dlg(adam)) && await adam.locator("#daGrab").count() === 1, "el Dr. Adam puede grabar el audio de bienvenida ahí mismo o subir un archivo");
  await adam.click("#daGrab"); await esperar(1600); await adam.click("#daStop"); await esperar(600);
  await adam.click("#daOk"); await esperar(900);
  E = await estado(); const tA = E.DB.temas.find(x => x.id === temaN.id);
  ok(tA.audio.startsWith(anaId + "/temas/") && E.FILES.includes(tA.audio), "el audio grabado queda guardado en la carpeta privada de Ana, unido al tema");
  t = await texto(adam);
  ok(/Audio de bienvenida/i.test(t) && /Aún no lo ha escuchado/.test(t), "en su ruta el Dr. Adam ve si ya lo escuchó");
  await foto(adam, "17-ruta-audio-de-bienvenida");
  // Cita de mañana (insertada directamente)
  const manana = new Date(Date.now() + 864e5); manana.setUTCHours(18, 0, 0, 0);
  await insertar({ filas: { sesiones: [{ id: "eeeeeeee-0000-4000-8000-0000000000e1", clienta_id: anaId, fecha: manana.toISOString(), lugar: "Zoom", enlace: "https://zoom.us/j/777", estado: "programada", zona: "America/Bogota" }] } });

  const ana10 = await contexto("Ana10", movil("America/Bogota"));
  await ana10.addInitScript(id => localStorage.setItem("vat_tour_" + id, "1"), anaId);
  await entrar(ana10, "ana@prueba.test", "clave-prueba-1"); await cerrarDialogo(ana10); await esperar(300);
  t = await texto(ana10);
  ok(/Se abre un tema nuevo para ti/i.test(t) && /Volver a confiar en mí/.test(t) && /Escuchar primero/.test(t), "en Hoy, lo primero: «Se abre un tema nuevo» con «Escuchar primero»");
  const mananaLocal = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Bogota" }).format(manana) === new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Bogota" }).format(new Date(Date.now() + 864e5));
  if (mananaLocal) ok(/Mañana nos vemos/i.test(t) && /Mañana, a las/.test(t), "la cita de mañana se anuncia como «Mañana nos vemos», con su enlace");
  await foto(ana10, "18-hoy-tema-nuevo-con-audio");
  await ana10.click("#temaNuevo [data-temaaudio]"); await esperar(700);
  ok(!(await ana10.locator("#player").getAttribute("class") || "").includes("hidden"), "el audio se escucha en el reproductor de la app");
  E = await estado();
  ok(!!E.DB.temas.find(x => x.id === temaN.id).escuchado, "queda marcado que ya lo escuchó");
  await pestaña(ana10, "proceso");
  ok(/Volver a escuchar al Dr. Adam/.test(await texto(ana10)), "en Mi proceso puede volver a escucharlo dentro del tema");

  // Resumen del mes
  await fichaAdam(anaId); await tabAdam("resumen");
  t = await texto(adam);
  ok(/Su mes · unas palabras tuyas/i.test(t) && /Lo que recorrió en/.test(t) && /ella no ve esta lista/.test(t), "el Dr. Adam ve, para inspirarse, lo que ella recorrió en el mes");
  ok(!/\d+ (sesiones|prácticas hechas|días seguidos)|racha/i.test(await adam.locator("#cResAdm").innerText()), "el resumen no muestra contadores ni rachas");
  await adam.click("#resProp"); await esperar(300);
  const prop = await adam.inputValue("#fRes [name=t]");
  ok(/^Ana, quiero dejarte unas palabras/.test(prop) && /\[/.test(prop), "propone un borrador con sus datos y huecos para la mirada del Dr. Adam");
  await adam.click("#fRes .btn.light"); await esperar(500);
  E = await estado();
  ok(!E.DB.resumenes.some(r => r.clienta_id === anaId && r.publicado), "no se publica mientras queden partes entre corchetes");
  await adam.fill("#fRes [name=t]", "Ana, este mes te vi elegirte en cosas pequeñas. Eso ya es volver a ti.");
  await adam.click("#resBorr"); await esperar(600);
  E = await estado();
  ok(E.DB.resumenes.some(r => r.clienta_id === anaId && !r.publicado), "se puede guardar como borrador");
  await ana10.reload(); await esperar(1200); await cerrarDialogo(ana10);
  ok(!/Tu mes ·/i.test(await texto(ana10)), "un borrador no lo ve ella");
  await adam.click("#fRes .btn.light"); await esperar(800); await cerrarDialogo(adam);
  E = await estado(); const res = E.DB.resumenes.find(r => r.clienta_id === anaId);
  ok(res.publicado && E.DB.resumenes.filter(r => r.clienta_id === anaId).length === 1, "al publicarlo se actualiza el mismo resumen, sin duplicarse");
  await foto(adam, "19-panel-resumen-del-mes");
  await ana10.reload(); await esperar(1200); await cerrarDialogo(ana10);
  t = await texto(ana10);
  ok(/Tu mes ·/i.test(t) && /te vi elegirte/.test(t), "ella lo ve en Hoy como «Tu mes»");
  await foto(ana10, "20-hoy-tu-mes");
  await ana10.click("#cResumen [data-resumen]"); await esperar(500);
  ok(/Lo que recorriste en/.test(await dlg(ana10)) && /Dr. Adam Arévalo/.test(await dlg(ana10)), "al abrirlo lo lee completo, firmado");
  await cerrarDialogo(ana10); await esperar(300);
  E = await estado();
  ok(!!E.DB.resumenes.find(r => r.id === res.id).visto, "el Dr. Adam sabrá que lo leyó");
  await pestaña(ana10, "proceso");
  ok(/Tus meses/i.test(await texto(ana10)), "queda guardado en Mi proceso, en «Tus meses»");
  await ana10.context().close();
  // Mi día: cita de mañana sin avisos activados
  await adam.click('[data-v="dia"]'); await esperar(600);
  const mananaMadrid = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(manana) === new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date(Date.now() + 864e5));
  if (mananaMadrid) ok(/No tiene el aviso de citas activado/.test(await texto(adam)) && await adam.locator("[data-recita]").count() >= 1, "el panel avisa de quién no recibirá el aviso de mañana y ofrece recordárselo por WhatsApp");
  // Recordatorio por WhatsApp 3 h 30 min antes de la sesión
  const pronto = { id: "eeeeeeee-0000-4000-8000-0000000000e2", clienta_id: anaId, fecha: new Date(Date.now() + 2 * 36e5).toISOString(), lugar: "Zoom", enlace: "https://zoom.us/j/888", estado: "programada", zona: "America/Bogota" };
  await insertar({ filas: { sesiones: [pronto] } });
  await adam.goto(BASE + "/?recordar=" + pronto.id); await esperar(1500);
  t = await dlg(adam);
  ok(/¿Avisarle por WhatsApp\?/.test(t), "al tocar el aviso del teléfono se abre el recordatorio listo para enviar");
  const txtRec = await adam.inputValue("#avTxt");
  // En Bogotá puede ser hoy o ya mañana, según la hora a la que corra la prueba
  const diaBog = d => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Bogota" }).format(d);
  const palabraDia = diaBog(new Date(pronto.fecha)) === diaBog(new Date()) ? "hoy" : "mañana";
  ok(new RegExp(`^Hola, Ana\\. Te recuerdo que ${palabraDia} tenemos nuestra sesión a las \\d{1,2}:\\d{2}`).test(txtRec) && /zoom\.us\/j\/888/.test(txtRec), "el mensaje lleva su nombre, el día (hoy o mañana), la hora y el enlace");
  ok(!/emergencia|crisis|psic|coach/i.test(txtRec), "el recordatorio no lleva etiquetas profesionales ni avisos de crisis");
  await cerrarDialogo(adam); await esperar(300);
  ok(/Recordatorio por enviar/i.test(await texto(adam)) && await adam.locator("[data-recordar]").count() === 1, "el panel muestra el recordatorio pendiente arriba");
  await foto(adam, "22-recordatorio-por-enviar");
  await adam.click("[data-recordar]"); await esperar(400);
  if (await adam.locator("#avTel").count()) await adam.fill("#avTel", "573001112233");
  await adam.evaluate(() => { window.__abierto = ""; window.open = u => { window.__abierto = u; return null; }; });
  await adam.click("#avGo"); await esperar(700);
  const abierto = await adam.evaluate(() => window.__abierto);
  ok(abierto.startsWith("https://wa.me/") && decodeURIComponent(abierto).includes(`Te recuerdo que ${palabraDia}`), "abre WhatsApp con el mensaje ya escrito");
  E = await estado();
  ok(!!E.DB.sesiones.find(x => x.id === pronto.id).recordado, "queda marcado que ya se lo envió");
  ok(await adam.locator("[data-recordar]").count() === 0, "y desaparece del panel");
  await adam.click('[data-v="ajustes"]'); await esperar(1500);
  ok(/Avisos en tu teléfono/i.test(await texto(adam)) && /3 h 30 min antes de cada sesión/.test(await texto(adam)), "en Ajustes el Dr. Adam puede activar los avisos en su teléfono");
  ok(/Tu Google Calendar/i.test(await texto(adam)) && await adam.locator("#fCal [name=u]").count() === 1, "en Ajustes puede conectar su Google Calendar pegando la dirección secreta");
  await adam.fill("#fCal [name=u]", "https://ejemplo.com/calendario.ics"); await adam.click("#fCal .btn"); await esperar(400);
  ok(!(await estado()).DB.calendario[0].ical, "no acepta una dirección que no sea de un calendario");
  await adam.fill("#fCal [name=u]", "https://calendar.google.com/calendar/ical/adam%40ejemplo.com/private-abc123/basic.ics"); await adam.click("#fCal .btn"); await esperar(1200);
  ok((await estado()).DB.calendario[0].ical.startsWith("https://calendar.google.com/"), "guarda la dirección de su Google Calendar");
  await foto(adam, "23-google-calendar");
  await adam.click('[data-v="panel"]'); await esperar(400);

  // ───────────────────────────────────────────────────────────────
  console.log("11. Panel organizado: Mi día, Acompañamientos, Agenda, Preparar la sesión, Mis contenidos y Ajustes");
  await adam.setViewportSize({ width: 1280, height: 900 });
  await adam.click('[data-v="dia"]'); await esperar(600); t = await texto(adam);
  const menu = await adam.locator("nav.tabs [data-v]").allInnerTexts();
  ok(menu.map(x => x.replace(/\d+/g, "").trim()).join("|") === "Mi día|Acompañamientos|Cómo están|Agenda|Mis contenidos|Ajustes", "menú de arriba: " + menu.map(x => x.trim()).join(", "));
  ok(/Lo que te toca/i.test(t) && /Tus citas de hoy/i.test(t) && /Tu rutina/i.test(t), "«Mi día» reúne pendientes, citas de hoy y la rutina");
  await foto(adam, "11-mi-dia");
  const antes = await adam.locator("[data-hecho]").count();
  ok(antes >= 1, "cada pendiente tiene su botón «Hecho»");
  if (antes) { await adam.locator("[data-hecho]").first().click(); await esperar(900); ok(await adam.locator("[data-hecho]").count() === antes - 1, "«Hecho» lo quita de la lista"); }
  await adam.click('[data-v="panel"]'); await esperar(600);
  ok(await adam.locator(".clienta .sem").count() >= 2, "cada acompañamiento lleva su color (te necesita, aún no entra, al día)");
  t = await texto(adam); ok(/Próxima cita:|Sin cita programada/.test(t), "la lista muestra la próxima cita de cada una");
  if (await adam.locator("#buscaC").count()) { await adam.fill("#buscaC", "bea"); await esperar(300); const vis = await adam.locator("#listaC .clienta:visible").allInnerTexts();
    ok(vis.length >= 1 && vis.every(x => /bea/i.test(x)), "el buscador filtra por nombre"); await adam.fill("#buscaC", ""); }
  await fichaAdam(anaId);
  const tabs = await adam.locator("#det nav.tabs [data-at]").allInnerTexts();
  ok(tabs.join("|") === "Resumen|Tras la sesión|Conversación|Su ruta|Citas y envíos", "cinco pestañas por persona: " + tabs.join(", "));
  ok(/Tus notas privadas/i.test(await texto(adam)), "las notas privadas están en «Resumen»");
  await tabAdam("enviar"); ok(/Enviarle algo nuevo/i.test(await texto(adam)), "«Citas y envíos» → Enviar");
  await adam.click("#prepS"); await esperar(900); t = await adam.locator("#dlg").innerText();
  ok(/Preparar la sesión/i.test(t) && /Cómo se ha sentido/i.test(t) && /Sus prácticas/i.test(t) && /Tus notas privadas/i.test(t), "«Preparar la sesión» reúne todo en una tarjeta");
  await foto(adam, "11-preparar-sesion");
  await adam.fill("#fPrepNota [name=t]", "Preguntarle por la conversación con su madre"); await adam.click("#fPrepNota .btn"); await esperar(900);
  ok(/conversación con su madre/.test(await adam.locator("#dlg").innerText()), "desde ahí se guarda una nota privada");
  await cerrarDialogo(adam);
  await adam.click('[data-v="agenda"]'); await esperar(900); t = await texto(adam);
  ok(/Tu agenda/i.test(t) && await adam.locator(".ag-dia").count() === 7, "la agenda muestra la semana, de lunes a domingo");
  await foto(adam, "11-agenda");
  await adam.click('[data-sem="7"]'); await esperar(800); ok(/Esta semana/.test(await texto(adam)), "se puede pasar a la semana siguiente y volver");
  await adam.click('[data-v="contenidos"]'); await esperar(500); await adam.click('[data-cv="motivacion"]'); await esperar(500);
  ok(await adam.locator("#fMot").count() === 1, "la motivación está en «Mis contenidos»");
  await adam.click('[data-v="ajustes"]'); await esperar(500); ok(await adam.locator("#fAj").count() === 1 && await adam.locator("#fMot").count() === 0, "«Ajustes» queda solo con los ajustes");
  await adam.setViewportSize({ width: 390, height: 844 }); await adam.click('[data-v="dia"]'); await esperar(600); await foto(adam, "11-mi-dia-movil");
  // Se está enfriando: el ánimo bajo dos días → aviso en «Mi día» y, desde el aviso del teléfono, WhatsApp con el mensaje ya escrito
  const ayerL = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date(Date.now() - 864e5)), antesL = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date(Date.now() - 3 * 864e5));
  await insertar({ filas: { animo: [{ clienta_id: beaId, dia: ayerL, nivel: 1 }, { clienta_id: beaId, dia: antesL, nivel: 2 }] } });
  await adam.setViewportSize({ width: 1280, height: 900 });
  await adam.goto(BASE + "/?acercarse=" + beaId); await esperar(1500); t = await adam.locator("#avTxt").inputValue().catch(() => "");
  ok(/estos días te han pesado/.test(t) && /Hola, Bea/.test(t), "el enlace del aviso abre WhatsApp con un mensaje ya escrito para ella");
  await cerrarDialogo(adam); t = await texto(adam);
  ok(/Se está enfriando/i.test(t) && /ánimo bajo/.test(t), "«Mi día» la muestra como «Se está enfriando» con su ánimo");
  await foto(adam, "12-se-enfria");
  await adam.locator(`[data-cari="${beaId}"]`).first().click(); await esperar(400); if (await adam.locator("#avTel").count()) await adam.fill("#avTel", "573001112233"); await adam.click("#avGo").catch(() => {}); await esperar(800);
  ok(!(await adam.locator(`[data-cari="${beaId}"]`).count()), "al abrir WhatsApp sale de «Lo que te toca»");

  // Página pública del programa
  const prog = await contexto("Programa", movil("America/Bogota", 360));
  await prog.goto(BASE + "/programa"); await esperar(600);
  const tp = await prog.locator("body").innerText();
  ok(/VOLVER A TI/.test(tp) && /programa/i.test(tp) && /proceso/i.test(tp), "la página del programa se abre en /programa");
  ok(!/sesi[oó]n|sesiones|psic[oó]log|coach|emergencia|crisis/i.test(tp), "la página del programa no habla de sesiones, etiquetas profesionales ni crisis");
  ok((await prog.locator("[data-wa]").first().getAttribute("href")).startsWith("https://wa.me/"), "el botón principal abre el WhatsApp del Dr. Adam");
  ok(await prog.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), "la página del programa cabe en un móvil de 360px");
  await foto(prog, "21-pagina-programa");
  await prog.context().close();

  // Cómo se sienten: calendario de ánimo en el panel
  console.log("Cómo se siente cada una (panel)");
  const diaMadrid = n => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date(Date.now() - n * 864e5));
  await insertar({ filas: { animo: [{ clienta_id: anaId, dia: diaMadrid(2), nivel: 2, palabra: "cansada" }, { clienta_id: anaId, dia: diaMadrid(5), nivel: 5, palabra: "en paz" }] } });
  await adam.click('[data-v="animo"]'); await esperar(900);
  t = await texto(adam);
  ok(/Cómo están hoy/i.test(t) && /Sus días ·/i.test(t) && await adam.locator(`.estados [data-cal="${anaId}"]`).count() === 1, "la pestaña «Cómo están» muestra una fila por persona y una columna por día");
  ok(await adam.locator(`[data-ce="${anaId}|${diaMadrid(2)}"].n2`).count() === 1 && /Días difíciles en los últimos 3 días: .*Ana/.test(t), "se ven sus caritas por día y quién tuvo días difíciles");
  await foto(adam, "22-panel-como-estan");
  await adam.click(`[data-ce="${anaId}|${diaMadrid(2)}"]`); await esperar(400);
  ok(/cansada/.test(await dlg(adam)) && /Difícil/.test(await dlg(adam)), "al tocar un día se ve su carita y su palabra");
  await adam.click("#ceCal"); await esperar(1000);
  t = await texto(adam);
  ok(/Cómo se siente Ana/i.test(t) && await adam.locator(".cal [data-amdia]").count() >= 1 && /en resumen/i.test(t), "desde ahí se abre su calendario del mes");
  await foto(adam, "23-panel-calendario-ella");
  await adam.click('[data-at="resumen"]'); await esperar(500);
  ok(/Cómo se siente · 14 días/i.test(await texto(adam)), "su resumen muestra sus últimos 14 días");
  await adam.click('[data-at-ir="animo"]'); await esperar(500);
  ok(/Cómo se siente Ana/i.test(await texto(adam)), "«Ver su calendario» lleva al calendario");
  await adam.setViewportSize({ width: 390, height: 844 }); await adam.click('[data-v="animo"]'); await esperar(900);
  await foto(adam, "24-panel-como-estan-movil");
  await adam.setViewportSize({ width: 1280, height: 900 });

  console.log("Privacidad de los avisos");
  const fuente = fs.readFileSync(path.join(DIR, "..", "index.html"), "utf8");
  const cuerpos = [...fuente.matchAll(/avisarPush\(([^;]*?)\)/g)].map(m => m[1]);
  ok(cuerpos.every(c => !/texto|mensaje|nota|palabra|\.t\.value|\$\{/.test(c.replace(/^[^,]*,?/, ""))), "los avisos al teléfono solo llevan frases neutras, nunca texto privado");
} catch (e) { fallos++; console.error("ERROR en el recorrido:", e); }
ok(errores.length === 0, "sin errores de JavaScript en la consola" + (errores.length ? ":\n    " + errores.join("\n    ") : ""));
console.log(`\n${pasos - fallos} de ${pasos} comprobaciones pasaron. Capturas en pruebas/capturas/`);
await browser.close(); srv.kill();
process.exit(fallos ? 1 : 0);
