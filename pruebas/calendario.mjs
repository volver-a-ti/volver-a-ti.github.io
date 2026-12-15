// Prueba de la lectura de Google Calendar (función «avisos»), con un calendario ficticio en formato iCal.
// Uso: node pruebas/calendario.mjs
import fs from "node:fs";
import path from "node:path";
const DIR = path.dirname(new URL(import.meta.url).pathname);
const src = fs.readFileSync(path.join(DIR, "../supabase/functions/avisos/index.ts"), "utf8");
const trozo = src.slice(src.indexOf("// ---------- calendario: inicio"), src.indexOf("// ---------- calendario: fin"));
const { planCalendario, icalUrl } = new Function(trozo + "; return { planCalendario, icalUrl };")();

let fallos = 0, pasos = 0;
const ok = (c, m) => { pasos++; if (c) console.log("  ok  " + m); else { fallos++; console.log("  FALLO  " + m); } };
const ahora = Date.UTC(2026, 11, 15, 12, 0, 0); // 15 dic 2026, 12:00 UTC
const personas = [{ id: "ana", nombre: "Ana Prueba", email: "ana@prueba.test" }, { id: "bea", nombre: "Beatriz Gómez", email: "bea@prueba.test" }, { id: "cris", nombre: "Cris", email: "cris@prueba.test" },
  { id: "lau1", nombre: "Laura Gómez", email: "l1@prueba.test" }, { id: "lau2", nombre: "Laura Pérez Díaz", email: "l2@prueba.test" }];
const ics = (...evs) => ["BEGIN:VCALENDAR", "VERSION:2.0", "X-WR-TIMEZONE:America/Bogota",
  "BEGIN:VTIMEZONE", "TZID:America/Bogota", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:-0500", "TZOFFSETTO:-0500", "END:STANDARD", "END:VTIMEZONE",
  ...evs.flatMap(e => ["BEGIN:VEVENT", ...e, "END:VEVENT"]), "END:VCALENDAR"].join("\r\n");

// 1. Por correo invitado, con Meet y hora de Bogotá
let txt = ics(
  ["UID:a1@google.com", "DTSTART;TZID=America/Bogota:20261216T180000", "DTEND;TZID=America/Bogota:20261216T190000", "SUMMARY:Sesión", "ORGANIZER:mailto:adam@ejemplo.com",
   "ATTENDEE;CN=Adam:mailto:adam@ejemplo.com", "ATTENDEE;CN=Ana;PARTSTAT=ACCEPTED:mailto:ana@prueba.test", "X-GOOGLE-CONFERENCE:https://meet.google.com/abc-defg-hij",
   "DESCRIPTION:Únete con Google Meet: https://meet.google.com/abc-defg-hij\\nOtras opciones", "STATUS:CONFIRMED"],
  // 2. Por nombre completo en el título, sin acentos y con Zoom en la descripción, partido en dos líneas
  ["UID:b1@google.com", "DTSTART:20261217T150000Z", "SUMMARY:Sesion con beatriz gomez", "DESCRIPTION:Entra aquí https://us02web.zoom.us/j/12345?pwd=a", " bc"],
  // 3. Solo el nombre de pila (única con ese nombre): se reconoce
  ["UID:c1@google.com", "DTSTART:20261218T150000Z", "SUMMARY:Sesión Ana"],
  // 3b. Dos Lauras: con solo «Laura» no se adivina; con el apellido sí
  ["UID:l1@google.com", "DTSTART:20261218T170000Z", "SUMMARY:Laura"],
  ["UID:l2@google.com", "DTSTART:20261218T180000Z", "SUMMARY:Sesión con Laura Pérez"],
  ["UID:k1@google.com", "DTSTART:20261218T190000Z", "SUMMARY:Cris"],
  ["UID:x1@google.com", "DTSTART:20261218T200000Z", "SUMMARY:Dentista"],
  // 4. Semanal con Ana, 3 veces, una excepción movida y un día quitado
  ["UID:r1@google.com", "DTSTART;TZID=America/Bogota:20261221T090000", "RRULE:FREQ=WEEKLY;COUNT=4", "EXDATE;TZID=America/Bogota:20270104T090000", "SUMMARY:Ana Prueba · proceso"],
  ["UID:r1@google.com", "RECURRENCE-ID;TZID=America/Bogota:20261228T090000", "DTSTART;TZID=America/Bogota:20261229T100000", "SUMMARY:Ana Prueba · proceso"],
  // 5. Todo el día: no es una sesión
  ["UID:d1@google.com", "DTSTART;VALUE=DATE:20261220", "SUMMARY:Ana Prueba vacaciones"],
  // 6. Pasada: no se crea
  ["UID:p1@google.com", "DTSTART:20261201T150000Z", "SUMMARY:Ana Prueba"]
);
let plan = planCalendario(txt, personas, [], ahora, "adam@ejemplo.com");
const por = u => plan.nuevas.find(n => n.gcal_uid.startsWith(u));
const a1 = por("a1");
ok(a1 && a1.clienta_id === "ana" && a1.fecha === "2026-12-16T23:00:00.000Z" && a1.zona === "America/Bogota", "la cita en la que invitó a Ana por correo se crea en su app, a las 18:00 de Bogotá");
ok(a1 && a1.enlace === "https://meet.google.com/abc-defg-hij" && a1.lugar === "Google Meet", "lleva el enlace de Google Meet");
const b1 = por("b1");
ok(b1 && b1.clienta_id === "bea" && b1.enlace === "https://us02web.zoom.us/j/12345?pwd=abc" && b1.lugar === "Zoom", "con su nombre completo en el título (sin acentos) también se reconoce, con su Zoom");
ok(por("c1")?.clienta_id === "ana", "con solo el nombre de pila se reconoce, si nadie más se llama así");
ok(!por("l1") && plan.sinDueno.some(x => x.titulo === "Laura"), "si dos personas se llaman igual, con solo el nombre no se adivina y se le muestra al Dr. Adam");
ok(por("l2")?.clienta_id === "lau2", "con nombre y apellido se reconoce a la Laura correcta");
ok(por("k1")?.clienta_id === "cris", "una persona con un solo nombre en su ficha también se reconoce");
ok(!por("x1") && plan.sinDueno.some(x => x.titulo === "Dentista"), "una cita personal sin nombre de nadie no llega a ninguna app");
const rs = plan.nuevas.filter(n => n.gcal_uid.startsWith("r1")).map(n => n.fecha).sort();
ok(JSON.stringify(rs) === JSON.stringify(["2026-12-21T14:00:00.000Z", "2026-12-29T15:00:00.000Z", "2027-01-11T14:00:00.000Z"]), "una cita semanal se repite, respetando el cambio de un día y el día quitado");
ok(!por("d1") && !por("p1"), "no se crean eventos de todo el día ni citas pasadas");

// Segunda vuelta: Ana movió su cita, borró la de Beatriz
const actuales = plan.nuevas.map((n, i) => ({ id: "s" + i, estado: "programada", ...n }));
txt = ics(
  ["UID:a1@google.com", "DTSTART;TZID=America/Bogota:20261216T190000", "SUMMARY:Sesión", "ATTENDEE:mailto:ana@prueba.test", "X-GOOGLE-CONFERENCE:https://meet.google.com/abc-defg-hij"],
  ["UID:r1@google.com", "DTSTART;TZID=America/Bogota:20261221T090000", "RRULE:FREQ=WEEKLY;COUNT=4", "EXDATE;TZID=America/Bogota:20270104T090000", "SUMMARY:Ana Prueba · proceso", "STATUS:CANCELLED"]
);
plan = planCalendario(txt, personas, actuales, ahora, "adam@ejemplo.com");
const cambio = id => plan.cambiar.find(c => c.id === actuales.find(a => a.gcal_uid.startsWith(id)).id);
ok(plan.nuevas.length === 0, "la segunda vez no se duplica nada");
ok(cambio("a1")?.upd.fecha === "2026-12-17T00:00:00.000Z", "si mueve la cita en Google Calendar, se mueve en la app");
ok(cambio("b1")?.upd.estado === "cancelada", "si la borra en Google Calendar, se cancela en la app");
ok(plan.cambiar.filter(c => c.upd.estado === "cancelada").length === 7, "las repeticiones canceladas también se cancelan");
// Una cita ya realizada no se toca
plan = planCalendario(txt, personas, actuales.map(a => ({ ...a, estado: a.gcal_uid.startsWith("b1") ? "realizada" : a.estado })), ahora, "");
ok(!plan.cambiar.some(c => c.id === actuales.find(a => a.gcal_uid.startsWith("b1")).id), "lo que ya marcó como realizada no se cambia");
// Calendario vacío o que no se pudo leer: no se cancela nada
plan = planCalendario("BEGIN:VCALENDAR\r\nEND:VCALENDAR", personas, actuales, ahora, "");
ok(plan.cambiar.length === 0, "si el calendario llega vacío no se cancela nada por error");
// Horario de verano (Madrid)
txt = ["BEGIN:VCALENDAR", "BEGIN:VEVENT", "UID:m1", "DTSTART;TZID=Europe/Madrid:20270320T100000", "RRULE:FREQ=WEEKLY;COUNT=3", "SUMMARY:Ana Prueba", "END:VEVENT", "END:VCALENDAR"].join("\n");
plan = planCalendario(txt, personas, [], Date.UTC(2027, 2, 1), "");
ok(plan.nuevas.map(n => n.fecha).join() === "2027-03-20T09:00:00.000Z,2027-03-27T09:00:00.000Z,2027-04-03T08:00:00.000Z", "las 10:00 de Madrid siguen siendo las 10:00 tras el cambio de hora");
// Direcciones permitidas
ok(icalUrl("https://calendar.google.com/calendar/ical/abc%40gmail.com/private-123/basic.ics") !== "", "acepta la dirección secreta de Google Calendar");
ok(icalUrl("webcal://p01-caldav.icloud.com/x.ics").startsWith("https://"), "acepta también un calendario de iCloud");
ok(icalUrl("http://calendar.google.com/x") === "" && icalUrl("https://ejemplo.com/x.ics") === "", "rechaza otras direcciones");
console.log(`\n${pasos - fallos} de ${pasos} comprobaciones pasaron.`); process.exit(fallos ? 1 : 0);
