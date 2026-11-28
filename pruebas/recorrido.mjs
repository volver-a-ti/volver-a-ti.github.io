// Recorrido completo con datos ficticios en un navegador sin pantalla (Chromium).
// Arranca el servidor simulado, usa dos cuentas ficticias (Ana, Bea) y la de Adam, y guarda capturas.
// Uso: node pruebas/recorrido.mjs   → capturas en pruebas/capturas/
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const DIR = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.join(DIR, "capturas"); fs.mkdirSync(OUT, { recursive: true });
const PUERTO = 8790, BASE = `http://localhost:${PUERTO}`;
const srv = spawn(process.execPath, [path.join(DIR, "servidor_simulado.mjs"), String(PUERTO)], { stdio: "inherit" });
await new Promise(r => setTimeout(r, 700));
const MOCK = fs.readFileSync(path.join(DIR, "supabase_simulado.js"), "utf8");

let fallos = 0, pasos = 0;
const ok = (c, m) => { pasos++; if (c) console.log("  ok  " + m); else { fallos++; console.log("  FALLO  " + m); } };
const estado = async () => (await fetch(BASE + "/__estado")).json();
const opciones = o => fetch(BASE + "/__opciones", { method: "POST", body: JSON.stringify(o) });
const esperar = ms => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const errores = [];
async function contexto(nombre, o) {
  const ctx = await browser.newContext({ ...o, permissions: ["microphone"] });
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: "text/javascript", body: MOCK }));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const page = await ctx.newPage();
  page.on("pageerror", e => errores.push(`${nombre}: ${e.message}`));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR|sin función|fallo simulado/i.test(m.text())) errores.push(`${nombre}: ${m.text()}`); });
  page.on("dialog", d => d.accept());
  await page.addInitScript(() => { window.open = () => ({ close() {}, location: "" }); });
  return page;
}
const movil = tz => ({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: tz, locale: "es-ES" });
const ana = await contexto("Ana", movil("America/Bogota"));
const bea = await contexto("Bea", movil("America/Mexico_City"));
const adam = await contexto("Adam", { viewport: { width: 1280, height: 900 }, timezoneId: "Europe/Madrid", locale: "es-ES" });
const foto = (p, n, full = true) => p.screenshot({ path: path.join(OUT, n + ".png"), fullPage: full });
const texto = p => p.locator("#root").innerText().then(x => x.toLowerCase());
const cerrarDialogo = p => p.evaluate(() => document.getElementById("dlg").open && document.getElementById("dlg").close());
async function saltarTour(p) { await esperar(900); if (await p.locator("#tourSal").count()) await p.click("#tourSal"); }
async function registrar(p, nombre, email, tel) {
  await p.goto(BASE + "/?nueva"); await p.fill("[name=nombre]", nombre); if (tel) await p.fill("[name=tel]", tel);
  await p.fill("[name=email]", email); await p.fill("[name=pass]", "clave-prueba-1"); await p.click("#fAuth .btn"); await esperar(500);
}
async function entrar(p, email, pass) { await p.goto(BASE + "/"); await p.fill("[name=email]", email); await p.fill("[name=pass]", pass); await p.click("#fAuth .btn"); await esperar(700); }
const pestaña = (p, t) => p.click(`.bnav [data-t="${t}"]`).then(() => esperar(400));
// fecha local (en la zona de quien escribe) para un datetime-local
const localInput = (d, tz) => { const f = new Intl.DateTimeFormat("sv-SE", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(d); return f.replace(" ", "T"); };
const horaEn = (d, tz) => new Intl.DateTimeFormat("es", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(d);

try {
  console.log("1. Registro y estado real de la cuenta");
  await registrar(ana, "Ana Prueba", "ana@prueba.test", "+57 300 111 2222");
  let t = await texto(ana);
  ok(/Tu cuenta está creada/i.test(t) && /Falta un paso/i.test(t), "tras registrarse ve «Tu cuenta está creada» y que falta la apertura");
  ok(/WhatsApp al número que dejaste/i.test(t), "menciona el aviso por WhatsApp solo porque dejó su número");
  await foto(ana, "01-registro-pendiente");
  await opciones({ confirmarCorreo: true });
  await registrar(bea, "Bea Prueba", "bea@prueba.test", "");
  t = await texto(bea);
  ok(/Confirma tu correo/i.test(t) && /bea@prueba\.test/i.test(t), "si el proveedor pide confirmar el correo, lo dice con su dirección");
  await foto(bea, "02-registro-confirmar-correo");
  await opciones({ confirmarCorreo: false, confirmar: "bea@prueba.test" });
  await entrar(bea, "bea@prueba.test", "clave-prueba-1");
  t = await texto(bea);
  ok(/Tu cuenta está creada/i.test(t) && !/WhatsApp al número/i.test(t), "sin número no promete aviso por WhatsApp y ofrece dejarlo");

  console.log("2. Activación desde el panel");
  await entrar(adam, "adam@prueba.test", "clave-adam-123");
  t = await texto(adam);
  ok(/2 personas nuevas te esperan/i.test(t), "el panel muestra las dos solicitudes");
  ok(await adam.locator("[data-elim]").count() === 2, "cada solicitud pendiente tiene «Eliminar»");
  for (let i = 0; i < 2; i++) { await adam.click("[data-activar]"); await esperar(700); await cerrarDialogo(adam); await esperar(300); }
  let E = await estado();
  ok(E.DB.perfiles.filter(p => p.estado === "activa").length === 3, "las dos cuentas quedan activas");

  console.log("3. Primera visita y estados vacíos");
  await ana.click("#re"); await esperar(800);
  ok(await ana.locator(".tour").count() === 1, "aparece la bienvenida guiada");
  await foto(ana, "03-bienvenida-guiada", false);
  await saltarTour(ana);
  t = await texto(ana);
  ok(/Tu siguiente paso/i.test(t) && /Volver a ti empieza aquí/i.test(t), "sin contenido, «Tu siguiente paso» ofrece «Volver a ti empieza aquí»");
  ok(!/Tenla a mano en tu móvil/i.test(t) && !/¿Quieres que te avise/i.test(t), "instalación y avisos no aparecen el primer día");
  const iPaso = t.indexOf("tu siguiente paso"), iAnimo = t.indexOf("¿cómo estás hoy?");
  ok(iPaso >= 0 && iAnimo > iPaso, "«¿Cómo estás hoy?» va debajo de la acción principal");
  await foto(ana, "04-inicio-primera-vez");
  await ana.click(".paso1 [data-mat]"); await esperar(400);
  ok(/Volver a ti empieza aquí/i.test(await ana.locator("#dlg").innerText()), "el botón abre la lectura existente de Biblioteca");
  await cerrarDialogo(ana);
  await pestaña(ana, "practicas"); t = await texto(ana);
  ok(/Aún no tienes una práctica asignada/i.test(t) && /leer «Volver a ti empieza aquí»/i.test(t), "Prácticas vacía ofrece la lectura inicial");
  await foto(ana, "05-practicas-vacia");
  await pestaña(ana, "canal"); t = await texto(ana); ok(/Aquí llegará lo que el Dr. Adam te envíe/i.test(t), "De Adam vacía explica qué llegará");
  await pestaña(ana, "ruta"); t = await texto(ana); ok(/Tu camino empieza aquí/i.test(t), "Ruta vacía");
  await pestaña(ana, "biblioteca"); t = await texto(ana); ok(/Para empezar/i.test(t) && /min de lectura/i.test(t), "Biblioteca destaca «Para empezar» y muestra duración");
  await foto(ana, "06-biblioteca");

  console.log("4. Diario: privado por defecto, compartido, mensaje y audio");
  await pestaña(ana, "diario");
  ok(await ana.locator("#fNota [name=v][value=yo]").isChecked(), "«Solo para mí» viene seleccionado");
  ok(/solo tú/i.test(await ana.locator("#quien").innerText()), "antes de guardar dice quién podrá leerla: solo tú");
  await ana.fill("#fNota [name=t]", "Hoy me sentí cansada y no quise decirlo. (privada)"); await ana.click("#bNota"); await esperar(500);
  await ana.check("#fNota [name=v][value=adam]");
  ok(/tú y el Dr. Adam/i.test(await ana.locator("#quien").innerText()) && /compartir/i.test(await ana.locator("#bNota").innerText()), "al elegir compartir, lo muestra antes de guardar");
  await foto(ana, "07-diario-compartir-elegido", false);
  await ana.fill("#fNota [name=t]", "Quiero contarte que pude decir que no. (compartida)"); await ana.click("#bNota"); await esperar(500);
  await ana.fill("#fMsg [name=t]", "Dr. Adam, ¿podemos hablar de mi madre en la próxima sesión? (mensaje)"); await ana.click("#fMsg .btn"); await esperar(600);
  ok(/Mensaje entregado al Dr. Adam/i.test(await texto(ana)), "el mensaje confirma la entrega cuando el sistema la confirma");
  await ana.click("#vozGo"); await esperar(2200); await ana.click("#vozStop"); await esperar(600);
  ok(await ana.locator("#vozUI audio").count() === 1, "el audio se puede escuchar antes de enviarlo");
  await foto(ana, "08-audio-vista-previa", false);
  await ana.click("#vozEnv"); await esperar(800);
  ok(/Audio entregado al Dr. Adam/i.test(await texto(ana)), "el audio confirma la entrega");
  E = await estado(); const anaId = E.USERS.find(u => u.email === "ana@prueba.test").id, beaId = E.USERS.find(u => u.email === "bea@prueba.test").id;
  const nAna = E.DB.notas.filter(n => n.clienta_id === anaId);
  ok(nAna.length === 4 && nAna.filter(n => n.compartida).length === 3, "en la base: 1 nota privada y 3 cosas enviadas/compartidas");
  await foto(ana, "09-diario");

  console.log("5. Necesito hablar");
  await adam.click('[data-v="ajustes"]'); await esperar(500);
  await adam.fill("[name=pz]", "Respondo de lunes a viernes, de 9:00 a 19:00, normalmente en menos de 24 horas."); await adam.click("#fAj .btn"); await esperar(400);
  await ana.reload(); await esperar(900); await cerrarDialogo(ana);
  await ana.click("#sos"); await esperar(300); t = await ana.locator("#dlg").innerText();
  ok(/No es una conversación en directo/i.test(t) && /lunes a viernes/i.test(t), "explica que es un mensaje y muestra el plazo configurado");
  ok(!/emergencia|911|crisis/i.test(t), "sin lenguaje de emergencias");
  await foto(ana, "10-necesito-hablar", false);
  await ana.fill("#fe [name=m]", "Me gustaría hablar antes del jueves"); await ana.click("#fe .btn"); await esperar(500);
  t = await ana.locator("#dlg").innerText();
  ok(/Mensaje enviado/i.test(t) && /Le llegó al Dr. Adam/i.test(t), "confirma el envío");
  await foto(ana, "11-necesito-hablar-enviado", false);
  await cerrarDialogo(ana);

  console.log("6. Panel: solo lo compartido");
  await adam.click('[data-v="panel"]'); await esperar(600);
  t = await texto(adam); ok(/Quiere hablar contigo/i.test(t) && /antes del jueves/i.test(t), "el panel recibe «Quiere hablar contigo»");
  await adam.click(`.clienta[data-c="${anaId}"]`); await esperar(800);
  t = await texto(adam);
  ok(/pude decir que no/i.test(t) && /mi madre/i.test(t) && /Nota de voz/i.test(t), "el panel muestra la nota compartida, el mensaje y el audio");
  ok(!/\(privada\)/i.test(t), "el panel NO muestra la nota «Solo para mí»");
  await foto(adam, "12-panel-resumen");

  console.log("7. Sesión de hoy y «Tras la sesión»");
  const hace1h = new Date(Date.now() - 60 * 6e4), en7 = new Date(Date.now() + 7 * 864e5);
  await adam.click('[data-at="sesiones"]'); await esperar(400);
  await adam.fill("#fSes [name=f]", localInput(hace1h, "Europe/Madrid")); await adam.fill("#fSes [name=l]", "Zoom"); await adam.fill("#fSes [name=u]", "https://zoom.us/j/123");
  await adam.click("#fSes .btn"); await esperar(700); await cerrarDialogo(adam);
  await adam.click('[data-at="seguimiento"]'); await esperar(500);
  ok(await adam.locator("#fSeg [name=ses]").inputValue() !== "", "elige sola la sesión de hoy");
  await adam.selectOption("#fSeg [name=pl]", { label: "Límites" }); await esperar(500);
  ok(/Un «no» pequeño/i.test(await adam.locator("#fSeg [name=prTit]").inputValue()), "la plantilla rellena tema, acuerdo y práctica");
  ok(/Ana/i.test(await adam.locator("#fSeg [name=nota]").inputValue()), "la nota modelo se personaliza con su nombre");
  await adam.fill("#fSeg [name=nota]", "Ana, te propongo esto porque hoy vimos cuánto te cuesta elegirte. Empieza con tu madre por algo pequeño.");
  const pdf = await adam.locator("#fSeg [name=rec] option", { hasText: "Guía de límites" }).getAttribute("value");
  await adam.selectOption("#fSeg [name=rec]", pdf);
  await adam.check("#fSeg [name=pon]"); await adam.fill("#fSeg [name=pxF]", localInput(en7, "Europe/Madrid").slice(0, 11) + "18:00");
  // recargar a mitad: no se pierde nada
  await adam.reload(); await esperar(900); await adam.click(`.clienta[data-c="${anaId}"]`); await esperar(700); await adam.click('[data-at="seguimiento"]'); await esperar(500);
  ok(/elegirte/i.test(await adam.locator("#fSeg [name=nota]").inputValue()) && (await adam.locator("#fSeg [name=rec]").inputValue()) === pdf, "al recargar a mitad, el borrador sigue ahí");
  await adam.click("#segPrev"); await esperar(400);
  t = await adam.locator("#dlg").innerText();
  ok(/Lo que acordamos/i.test(t) && /Límites/i.test(t) && /Abrir mi práctica/i.test(t) && /Guía de límites/i.test(t), "la vista previa muestra lo que verá ella");
  await foto(adam, "13-panel-vista-previa", false);
  await cerrarDialogo(adam);
  await foto(adam, "14-panel-tras-la-sesion");
  await adam.locator("#segPub").dblclick(); await esperar(1200); await cerrarDialogo(adam);
  E = await estado();
  const seg = E.DB.seguimientos.filter(s => s.clienta_id === anaId);
  ok(seg.length === 1, "doble toque en Publicar: un solo seguimiento");
  ok(E.DB.practicas.filter(p => p.clienta_id === anaId).length === 1 && E.DB.recursos.filter(r => r.clienta_id === anaId).length === 1, "una sola práctica y un solo PDF enviados");
  ok(E.DB.sesiones.filter(s => s.clienta_id === anaId).length === 2 && E.DB.sesiones.find(s => s.id === seg[0].sesion_id)?.estado === "realizada", "la sesión queda realizada y la próxima cita creada una vez");
  ok(E.DB.practicas.find(p => p.id === seg[0].practica_id)?.recurso_id === seg[0].recurso_id, "el PDF queda adjunto a la práctica");
  ok(E.FILES.some(f => f.startsWith(anaId + "/")), "el PDF se copió a la carpeta de Ana");
  // reintento tras un error: Bea
  await adam.click('[data-v="panel"]'); await esperar(500); await adam.click(`.clienta[data-c="${beaId}"]`); await esperar(700); await adam.click('[data-at="seguimiento"]'); await esperar(500);
  await adam.selectOption("#fSeg [name=pl]", { label: "Culpa" }); await esperar(400);
  await adam.selectOption("#fSeg [name=rec]", pdf);
  await opciones({ fallarUnaVez: "seguimientos" });
  await adam.click("#segPub"); await esperar(900);
  E = await estado(); ok(!E.DB.seguimientos.some(s => s.clienta_id === beaId), "si falla la red, no se publica a medias el seguimiento");
  await adam.click("#segPub"); await esperar(1200); await cerrarDialogo(adam);
  E = await estado();
  ok(E.DB.seguimientos.filter(s => s.clienta_id === beaId).length === 1 && E.DB.practicas.filter(p => p.clienta_id === beaId).length === 1 && E.DB.recursos.filter(r => r.clienta_id === beaId).length === 1, "al reintentar tras el error no hay duplicados");

  console.log("8. Ella lo ve: Inicio, práctica, PDF, Ruta, cita en su hora");
  await ana.reload(); await esperar(1000); await cerrarDialogo(ana);
  await pestaña(ana, "inicio"); t = await texto(ana);
  ok(/Tu siguiente paso · Lo que acordamos/i.test(t) || /TU SIGUIENTE PASO · LO QUE ACORDAMOS/i.test(t), "Inicio muestra «Lo que acordamos» como siguiente paso");
  ok(/elegirte/i.test(t), "con la nota personal de Adam");
  const pxS = E.DB.sesiones.find(s => s.id === seg[0].proxima_id);
  ok(t.includes(horaEn(new Date(pxS.fecha), "America/Bogota")), `la próxima cita se muestra en la hora de Bogotá (${horaEn(new Date(pxS.fecha), "America/Bogota")}; Adam la puso a las 18:00 de Madrid)`);
  await foto(ana, "15-inicio-lo-que-acordamos");
  await ana.click(".paso1 [data-verpr]"); await esperar(400);
  t = await ana.locator("#dlg").innerText();
  ok(/Un «no» pequeño/i.test(t) && /5 min/i.test(t) && /Guía de límites/i.test(t) && /Pendiente/i.test(t), "la práctica muestra instrucciones, duración, PDF y estado");
  await ana.click("#dlg [data-pr]"); await esperar(700);
  ok(/Hecha hoy/i.test(await ana.locator("#dlg").innerText()), "se puede marcar como hecha");
  await foto(ana, "16-practica-abierta", false);
  await ana.click("#dlg [data-abrir]"); await esperar(400);
  E = await estado(); ok(E.DB.recursos.find(r => r.id === seg[0].recurso_id).visto, "el PDF se abre (queda como visto)");
  await cerrarDialogo(ana);
  await pestaña(ana, "ruta"); t = await texto(ana);
  ok(/En qué estamos trabajando/i.test(t), "Ruta empieza por «En qué estamos trabajando» y el historial");
  await foto(ana, "17-ruta");
  await pestaña(ana, "practicas"); t = await texto(ana); ok(/Lo que acordamos practicar/i.test(t) && /Alimentación · opcional/i.test(t), "Prácticas prioriza lo asignado; alimentación queda en segundo plano");
  await foto(ana, "18-practicas");
  await pestaña(ana, "canal"); t = await texto(ana); ok(/Es parte de tu práctica/i.test(t) && /PDF/i.test(t), "De Adam distingue el PDF y lo enlaza a su práctica");
  await foto(ana, "19-de-adam");

  console.log("9. Sesión hoy con enlace (Bea, en México)");
  const en2h = new Date(Date.now() + 2 * 36e5);
  await adam.click('[data-at="sesiones"]'); await esperar(400);
  await adam.fill("#fSes [name=f]", localInput(en2h, "Europe/Madrid")); await adam.fill("#fSes [name=u]", "https://meet.google.com/abc"); await adam.click("#fSes .btn"); await esperar(700); await cerrarDialogo(adam);
  if (await bea.locator("#re").count()) await bea.click("#re"); else await bea.reload(); await esperar(900); await saltarTour(bea);
  t = await texto(bea);
  const diaBea = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Mexico_City" }).format(en2h) === new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Mexico_City" }).format(new Date());
  if (diaBea) ok(/Hoy, a las/i.test(t) && /Unirme a mi sesión/i.test(t) && t.includes(horaEn(en2h, "America/Mexico_City")), "con sesión hoy: hora local de México y «Unirme a mi sesión»");
  else console.log("  (omitido: en México la sesión cae mañana a esta hora)");
  ok(!/pude decir que no|Ana Prueba/i.test(t), "Bea no ve nada de Ana");
  await foto(bea, "20-inicio-sesion-hoy");

  console.log("10. Cierre: «Lo que te llevas»");
  await adam.click('[data-at="seguimiento"]'); await esperar(500);
  await adam.selectOption("#fSeg [name=tipo]", "cierre"); await esperar(400);
  await adam.fill("#fSeg [name=tema]", "Tu proceso conmigo"); await adam.fill("#fSeg [name=acuerdo]", "Aprendiste a reconocer la culpa que no es tuya y a elegirte sin castigarte.");
  await adam.selectOption("#fSeg [name=ses]", ""); await adam.selectOption("#fSeg [name=pr]", ""); await adam.selectOption("#fSeg [name=rec]", "");
  await adam.click("#segPub"); await esperar(900); await cerrarDialogo(adam);
  // la sesión de hoy (más tarde) sigue mandando; la quitamos para ver el cierre
  E = await estado(); const sesBea = E.DB.sesiones.find(s => s.clienta_id === beaId && s.enlace === "https://meet.google.com/abc");
  await adam.click('[data-at="sesiones"]'); await esperar(400); await adam.selectOption(`[data-sesest="${sesBea.id}"]`, "cancelada"); await esperar(400);
  await bea.reload(); await esperar(1000); await cerrarDialogo(bea);
  t = await texto(bea); ok(/Lo que te llevas/i.test(t) && /elegirte sin castigarte/i.test(t), "al terminar, Inicio muestra «Lo que te llevas»");
  await foto(bea, "21-inicio-lo-que-te-llevas");

  console.log("10b. Eliminar desde el panel");
  await adam.click('[data-v="panel"]'); await esperar(500); await adam.click(`.clienta[data-c="${beaId}"]`); await esperar(700);
  await adam.click("#eliminarP"); await esperar(300);
  ok(await adam.locator("#elOk").isDisabled(), "pide escribir su nombre antes de eliminar");
  await foto(adam, "25-panel-eliminar", false);
  await adam.fill("#elNom", "bea"); await adam.click("#elOk"); await esperar(900);
  E = await estado();
  ok(!E.USERS.some(u => u.id === beaId) && !E.DB.seguimientos.some(s => s.clienta_id === beaId) && !E.FILES.some(f => f.startsWith(beaId)), "Bea, sus datos y sus archivos se eliminan");
  ok(E.DB.notas.some(n => n.clienta_id === anaId) && !/bea prueba/i.test(await texto(adam)), "Ana sigue intacta y Bea desaparece del panel");

  console.log("11. Mi cuenta, avisos y PIN");
  await ana.click("#cuenta"); await esperar(400); t = await texto(ana);
  ok(/Mi cuenta/i.test(t) && /Proteger mi espacio/i.test(t) && /Cambiar mi contraseña/i.test(t), "PIN y contraseña están en «Mi cuenta»");
  ok(/Avisos en este dispositivo/i.test(t) || !(await ana.evaluate(() => "PushManager" in window)), "las preferencias de avisos están en «Mi cuenta»");
  await ana.fill("#fNuevoPin [name=p]", "4321"); await ana.click("#fNuevoPin .btn"); await esperar(400);
  ok(/pide un PIN/i.test(await texto(ana)), "PIN guardado (en este dispositivo)");
  await foto(ana, "22-mi-cuenta");
  await pestaña(ana, "diario"); t = await texto(ana); ok(!/Proteger mi espacio|Avisos en este/i.test(t), "el Diario ya no mezcla PIN ni avisos");

  console.log("12. Recuperación de contraseña");
  await ana.click("#cuenta"); await esperar(300); await ana.click("#out"); await esperar(500);
  await ana.click("#olvido"); await esperar(300);
  t = await texto(ana); ok(/Olvidé mi contraseña/i.test(t) && !/te dará una contraseña/i.test(t), "pantalla clara para pedir el enlace, sin prometer contraseñas por WhatsApp");
  await ana.fill("#fRec [name=email]", "ana@prueba.test"); await ana.click("#fRec .btn"); await esperar(500);
  t = await texto(ana); ok(/Revisa tu correo/i.test(t) && /WhatsApp/i.test(t), "confirma el envío y deja WhatsApp como ayuda si no llega");
  await foto(ana, "23-recuperar-enviado");
  E = await estado(); ok(E.OPCIONES.correos.some(c => c.a === "ana@prueba.test" && c.redirectTo === BASE + "/"), "usa el enlace de recuperación del proveedor, de vuelta a la app");
  await ana.goto("about:blank"); await ana.goto(BASE + "/#mock_recuperar=" + anaId); await esperar(1200);
  ok(/Elige tu contraseña nueva/i.test(await ana.locator("#dlg").innerText()), "al abrir el enlace pide la contraseña nueva");
  await ana.fill("#fp [name=p]", "nueva-clave-ana-9"); await ana.click("#fp .btn"); await esperar(900);
  await ana.evaluate(() => localStorage.clear());
  await entrar(ana, "ana@prueba.test", "nueva-clave-ana-9"); await cerrarDialogo(ana);
  ok(/Bienvenida, Ana/i.test(await texto(ana)), "entra con la contraseña nueva");
  await ana.goto("about:blank"); await ana.goto(BASE + "/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired"); await esperar(700);
  ok(/caducó/i.test(await texto(ana)), "un enlace caducado lleva a pedir uno nuevo");

  console.log("13. Pestañas en pantallas pequeñas");
  for (const w of [320, 360]) {
    const p = await contexto("Ana" + w, { viewport: { width: w, height: 700 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: "America/Bogota" });
    await p.addInitScript(id => localStorage.setItem("vat_tour_" + id, "1"), anaId);
    await entrar(p, "ana@prueba.test", "nueva-clave-ana-9");
    const cortes = await p.$$eval(".bnav button", bs => bs.filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.innerText));
    ok(cortes.length === 0, `a ${w}px se leen los seis nombres de las pestañas${cortes.length ? " (cortados: " + cortes.join(", ") + ")" : ""}`);
    const alto = await p.$eval(".bnav button", b => b.getBoundingClientRect().height); ok(alto >= 44, `botones de pestaña de al menos 44px de alto (${Math.round(alto)}px)`);
    await foto(p, `24-pestanas-${w}px`, false);
    await p.context().close();
  }
} catch (e) { fallos++; console.error("ERROR en el recorrido:", e); }
ok(errores.length === 0, "sin errores de JavaScript en la consola" + (errores.length ? ":\n    " + errores.join("\n    ") : ""));
console.log(`\n${pasos - fallos} de ${pasos} comprobaciones pasaron. Capturas en pruebas/capturas/`);
await browser.close(); srv.kill();
process.exit(fallos ? 1 : 0);
