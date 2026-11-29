// Recorrido completo en Chromium contra el stack LOCAL (bash pruebas/stack.sh + node pruebas/proxy.mjs + next start).
// Comprueba los criterios de aceptación de la Fase 1 y deja capturas en pruebas/capturas/.
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import fs from "node:fs";
import Stripe from "stripe";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const APP = "http://localhost:3000";
const CAP = new URL("./capturas/", import.meta.url).pathname; fs.mkdirSync(CAP, { recursive: true });
const sql = (q) => execSync(`docker exec -i -e PGPASSWORD=postgres vat-db psql -h localhost -U postgres -d postgres -tA`, { input: q }).toString().trim();
let ok = 0, fallos = 0;
const comprobar = (c, msg) => { if (c) { ok++; console.log("  ok ", msg); } else { fallos++; console.log("  FALLA", msg); } };
const u = Date.now().toString(36);
const ANA = { email: `ana-${u}@prueba.local`, clave: "clave-segura-1" }, ADAM = { email: `adam-${u}@prueba.local`, clave: "clave-segura-2" };

const navegador = await chromium.launch();
const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-ES", timezoneId: "America/Mexico_City" });
const p = await ctx.newPage();
const errores = []; p.on("pageerror", (e) => errores.push(e.message));
const foto = (n) => p.screenshot({ path: `${CAP}${n}.png`, fullPage: true });
const ir = async (ruta) => { await p.goto(APP + ruta); await p.waitForLoadState("networkidle"); };

console.log("1) Registro y bienvenida");
await ir("/");
await foto("01-portada");
await ir("/hoy");
comprobar(p.url().includes("/entrar"), "sin sesión, /hoy redirige a /entrar");
await ir("/registro");
await p.fill("input[name=nombre]", "Ana");
await p.fill("input[name=email]", ANA.email);
await p.fill("input[name=clave]", ANA.clave);
await p.click("button:has-text('Crear mi cuenta')");
comprobar(await p.getByText("aceptar la política").isVisible(), "pide aceptar la privacidad");
await p.check("input[name=acepto]");
await p.click("button:has-text('Crear mi cuenta')");
await p.waitForURL("**/bienvenida");
comprobar(true, "registro con sesión → bienvenida");
await p.click("button:has-text('Continuar')");                // nombre
await p.click("button:has-text('Omitir')");                   // edad (sensible, omitida)
await p.click("button:has-text('Descansar mejor')"); await p.click("button:has-text('Sentirme más tranquila')"); await p.click("button:has-text('Continuar')");
await foto("02-bienvenida");
await p.click("button:has-text('Omitir')");                   // estado emocional omitido
await p.click("button:has-text('A veces me cuesta')"); await p.click("button:has-text('Continuar')");
await p.click("button:has-text('Un poco')"); await p.click("button:has-text('Continuar')");
await p.click("button:has-text('Omitir')");                   // alimentación
await p.click("button:has-text('10 minutos')"); await p.click("button:has-text('Continuar')");
await p.click("button:has-text('Continuar')"); await p.click("button:has-text('Continuar')");
await p.click("button:has-text('Crear mi plan')");
await p.getByText("Tus hábitos para empezar").waitFor();
await foto("03-plan-inicial");
const nh = await p.locator(".tarjeta .item").count();
comprobar(nh === 3, `plan de 10 min con 3 hábitos (${nh})`);
comprobar(sql(`select edad is null and estado_emocional is null from perfil_bienestar b join auth.users u on u.id=b.user_id where u.email='${ANA.email}'`) === "t", "las preguntas omitidas quedan vacías");
comprobar(sql(`select origen from perfiles where email='${ANA.email}'`) === "app", "la cuenta queda con origen app (no aparece en el panel 1:1)");
await p.click("button:has-text('Ir a mi día')");
await p.waitForURL("**/hoy**"); await p.waitForLoadState("networkidle");

console.log("2) Hoy");
comprobar(await p.getByRole("heading", { name: /Ana/ }).isVisible(), "saludo personalizado");
comprobar(await p.getByText("Mensaje del Dr. Adam Arévalo").isVisible(), "mensaje del día visible");
comprobar(await p.getByText("Texto provisional").isVisible(), "el mensaje provisional está identificado");
comprobar(await p.getByText("Sugerido para empezar").isVisible(), "reto sugerido según la bienvenida");
await p.click("button.animo:has-text('Bien')");
await p.click("button:has-text('Tranquila')");
await p.click("button:has-text('Guardar')");
await p.getByText("Solo tú ves esta información").waitFor();
await p.waitForTimeout(400);
comprobar(sql(`select count(*) from checkins c join auth.users u on u.id=c.user_id where u.email='${ANA.email}'`) === "1", "check-in guardado");
const manana = p.locator("details:has-text('Mi mañana')");
if (!(await manana.getAttribute("open") !== null)) await manana.locator("summary").click();
const mas = p.getByRole("button", { name: /Sumar un vasos/ });
if (await mas.count()) { await mas.first().click(); await mas.first().click(); await p.waitForTimeout(600); }
comprobar(sql(`select valor from habito_registros r join habitos h on h.id=r.habito_id join auth.users u on u.id=h.user_id where u.email='${ANA.email}' and h.clave='agua'`) === "2", "hidratación: 2 vasos registrados");
await p.reload(); await p.waitForLoadState("networkidle");
await foto("04-hoy");
comprobar((await p.locator("details").count()) === 3, "Hoy dividido en mañana, tarde y noche");

console.log("3) Retos");
await ir("/retos"); await foto("05-retos");
await ir("/retos/eligiendote");
comprobar(await p.getByText("Desbloquear con Volver a Ti Plus").isVisible(), "Eligiéndote (Plus) muestra cómo desbloquear");
comprobar((await p.locator("a[href='/retos/eligiendote/dia/1']").count()) > 0, "día 1 disponible como muestra");
await ir("/retos/eligiendote/dia/2");
comprobar(await p.getByText("Este día es para participantes").isVisible(), "día 2 bloqueado sin Plus");
await ir("/retos/dormir-mejor");
await p.click("button:has-text('Comenzar hoy')");
await p.waitForURL("**/dormir-mejor/dia/1"); await p.waitForLoadState("networkidle");
await p.fill("textarea", "Me cuesta soltar el trabajo por la noche.");
await p.click("button.opcion:has-text('Con calma')");
await p.locator(".check").first().click();
await foto("06-dia-reto");
await p.click("button:has-text('Completar el día')");
await p.getByText("Ir al día 2").waitFor();
comprobar(sql(`select count(*) from progreso_dias pd join auth.users u on u.id=pd.user_id where u.email='${ANA.email}' and completado is not null`) === "1", "día 1 completado y guardado");
await ir("/retos/dormir-mejor/dia/3");
comprobar(await p.getByText("se abrirá más adelante").isVisible(), "los días futuros se abren a su ritmo");

console.log("4) Bienestar");
await ir("/bienestar"); await foto("07-bienestar");
await ir("/bienestar/respira");
await p.click("text=Respiración 4-6 para bajar el ritmo");
await p.waitForLoadState("networkidle");
await p.click("button:has-text('Empezar')");
await p.waitForTimeout(1200);
comprobar(await p.getByText(/Ciclo 1 de/).isVisible(), "guía de respiración funcionando");
await foto("08-respiracion");
await ir("/bienestar/nutre");
await p.fill("input[placeholder='huevo, calabacín, cebolla']", "huevo, cebolla");
comprobar(await p.getByText("Tortilla de verduras").first().isVisible(), "«¿Qué puedo cocinar hoy?» sugiere recetas");
await foto("09-nutre");
const plus = sql(`select id from contenidos where acceso='plus' and tipo='receta' limit 1`);
await ir(`/contenido/${plus}`);
comprobar(await p.getByText("Ver membresías").isVisible(), "contenido Plus bloqueado para cuenta gratis");
await ir("/bienestar/muevete"); await p.click("text=Movilidad suave de 5 minutos"); await p.waitForLoadState("networkidle");
await p.click("button:has-text('Empezar con temporizador')");
comprobar(await p.getByText("Paso 1 de").isVisible(), "rutina con temporizador");
await ir("/bienestar/necesito");
await p.click("button:has-text('Necesito dejar de pensar tanto')");
comprobar(await p.getByText("Tu mente no necesita resolverlo todo").isVisible(), "«Lo que necesito hoy» responde y recomienda");
await foto("10-necesito");

console.log("5) Diario privado y protocolo de crisis");
await ir("/bienestar/diario/nuevo?tipo=gratitud");
await p.fill("textarea", "Agradezco el café de la mañana y una llamada con mi hermana.");
await p.click("button:has-text('Guardar')");
await p.waitForURL("**/bienestar/diario"); await p.waitForLoadState("networkidle");
comprobar(await p.getByText("Agradezco el café").isVisible(), "entrada del diario guardada y listada");
await ir("/bienestar/diario/nuevo");
await p.fill("textarea", "Hoy siento que no quiero vivir así.");
await p.click("button:has-text('Guardar')");
await p.getByText("Estamos contigo").waitFor();
comprobar(true, "señal de riesgo → tarjeta de apoyo con recursos");
await foto("11-apoyo-crisis");
comprobar(sql(`select count(*) from eventos e join auth.users u on u.id=e.user_id where u.email='${ANA.email}' and props::text ilike '%vivir%'`) === "0", "la analítica no recibe texto del diario");
await ir("/bienestar/sueno");
await p.click("button.opcion:has-text('Regular')"); await p.click("button:has-text('Guardar')");
await p.getByText("Guardado.").waitFor();
comprobar(true, "diario de sueño guardado");

console.log("6) Pagos: webhook firmado de Stripe concede Plus");
const anaId = sql(`select id from auth.users where email='${ANA.email}'`);
sql(`update planes set stripe_price_mensual='price_plus_mensual' where id='plus'`);
const st = new Stripe("sk_test_local_sin_red");
const evento = (id, estado) => JSON.stringify({ id, object: "event", type: "customer.subscription.updated", data: { object: {
  id: "sub_prueba", object: "subscription", customer: "cus_prueba", status: estado, cancel_at_period_end: false, metadata: { user_id: anaId, plan: "plus" },
  items: { data: [{ price: { id: "price_plus_mensual", recurring: { interval: "month" } }, current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400 }] } } } });
const enviar = async (cuerpo, firma) => (await fetch(`${APP}/api/stripe/webhook`, { method: "POST", headers: { "stripe-signature": firma, "content-type": "application/json" }, body: cuerpo })).status;
const c1 = evento("evt_1", "active");
comprobar(await enviar(c1, "t=1,v1=falsa") === 400, "webhook con firma falsa → rechazado");
comprobar(sql(`select count(*) from suscripciones where user_id='${anaId}'`) === "0", "sin firma válida no hay acceso");
comprobar(await enviar(c1, st.webhooks.generateTestHeaderString({ payload: c1, secret: "whsec_prueba_local" })) === 200, "webhook firmado → aceptado");
comprobar(await enviar(c1, st.webhooks.generateTestHeaderString({ payload: c1, secret: "whsec_prueba_local" })) === 200, "evento repetido → idempotente");
comprobar(sql(`select plan||':'||estado from suscripciones where user_id='${anaId}'`) === "plus:active", "suscripción Plus registrada");
await ir("/mi-espacio/membresia"); await foto("12-membresia");
comprobar(await p.getByText("Volver a Ti Plus").first().isVisible(), "membresía muestra Plus");
await ir("/retos/eligiendote");
await p.click("button:has-text('Comenzar hoy')"); await p.waitForURL("**/eligiendote/dia/1"); await p.waitForLoadState("networkidle");
comprobar(await p.getByText("Reconectar conmigo").isVisible(), "con Plus puede empezar Eligiéndote (semana 1)");
await foto("13-eligiendote-dia1");
const c2 = evento("evt_2", "canceled");
await enviar(c2, st.webhooks.generateTestHeaderString({ payload: c2, secret: "whsec_prueba_local" }));
comprobar(sql(`select nivel_acceso('${anaId}')`) === "gratis", "al cancelarse la suscripción vuelve a Gratis");

console.log("7) Panel de administración");
const ctxA = await navegador.newContext({ viewport: { width: 1280, height: 900 }, locale: "es-ES" });
const a = await ctxA.newPage(); a.on("pageerror", (e) => errores.push(e.message));
await a.goto(`${APP}/registro`); await a.fill("input[name=nombre]", "Adam"); await a.fill("input[name=email]", ADAM.email); await a.fill("input[name=clave]", ADAM.clave);
await a.check("input[name=acepto]"); await a.click("button:has-text('Crear mi cuenta')"); await a.waitForURL("**/bienvenida");
await a.goto(`${APP}/admin`); await a.waitForLoadState("networkidle");
comprobar(a.url().endsWith("/hoy") || a.url().includes("/bienvenida"), "una usuaria normal no entra al panel");
sql(`insert into admins select id from auth.users where email='${ADAM.email}'`);
await a.goto(`${APP}/admin`); await a.waitForLoadState("networkidle");
comprobar(await a.getByRole("heading", { name: "Resumen" }).isVisible(), "admin ve el resumen de métricas");
await a.screenshot({ path: `${CAP}14-panel-resumen.png`, fullPage: true });
const html = await a.content();
comprobar(!html.includes("no quiero vivir") && !html.includes("Agradezco el café"), "el panel no expone el diario");
const rid = sql(`select id from retos where slug='dormir-mejor'`);
await a.goto(`${APP}/admin/retos/${rid}/dia/2`); await a.waitForLoadState("networkidle");
await a.click("button:has-text('+ Texto')");
await a.locator(".bloque-editor textarea").last().fill("Bloque nuevo añadido desde el editor visual.");
await a.click("button:has-text('Guardar día')"); await a.getByText("Guardado ✓").waitFor();
await a.screenshot({ path: `${CAP}15-editor-bloques.png`, fullPage: true });
comprobar(sql(`select bloques::text like '%editor visual%' from reto_dias where reto_id='${rid}' and dia=2`) === "t", "editor de bloques guarda el día");
comprobar(Number(sql(`select count(*) from auditoria where tabla='reto_dias'`)) >= 1, "el cambio queda en el registro de acciones");
await a.goto(`${APP}/admin/usuarias`); await a.waitForLoadState("networkidle");
comprobar(await a.getByText(ANA.email).isVisible(), "admin ve la lista de usuarias");
await a.goto(`${APP}/admin/contenidos/nuevo`); await a.waitForLoadState("networkidle");
await a.locator("label:has-text('Título') input").first().fill("Meditación de prueba");
await a.locator("label:has-text('Publicado') input").check();
await a.click("button:has-text('Guardar')"); await a.waitForURL(/admin\/contenidos\/[0-9a-f-]{36}/);
comprobar(sql(`select count(*) from contenidos where titulo='Meditación de prueba'`) === "1", "admin crea un contenido sin programar");

console.log("8) Privacidad: exportar y eliminar");
const exp = await p.request.get(`${APP}/api/cuenta/exportar`);
const datos = await exp.json();
comprobar(datos.diario?.length === 2 && datos.checkins?.length === 1, "la exportación incluye sus datos");
comprobar(!JSON.stringify(datos).includes(ADAM.email), "la exportación no incluye datos de otras personas");
await ir("/mi-espacio/privacidad");
await p.fill("input[type=text]", "ELIMINAR");
await p.click("button:has-text('Eliminar mi cuenta')");
await p.waitForURL((x) => x.pathname === "/" || x.pathname === "/entrar");
comprobar(sql(`select count(*) from auth.users where email='${ANA.email}'`) === "0", "cuenta eliminada");
comprobar(sql(`select count(*) from diario where user_id='${anaId}'`) === "0", "su diario se borró con la cuenta");

console.log("9) Modo oscuro");
const ctxD = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: "dark" });
const d = await ctxD.newPage(); await d.goto(`${APP}/`); await d.waitForLoadState("networkidle");
await d.screenshot({ path: `${CAP}16-portada-oscuro.png` });
const fondo = await d.evaluate(() => getComputedStyle(document.body).backgroundColor);
comprobar(fondo === "rgb(18, 13, 12)", `modo oscuro aplicado (${fondo})`);
const ancho = await p.evaluate(() => document.documentElement.scrollWidth);
comprobar(ancho <= 390, "sin desbordamiento horizontal en móvil");

comprobar(errores.length === 0, `sin errores de JavaScript en las páginas${errores.length ? ": " + errores.slice(0, 3).join(" | ") : ""}`);
await navegador.close();
console.log(`\n${ok} correctas, ${fallos} fallidas`);
process.exit(fallos ? 1 : 0);
