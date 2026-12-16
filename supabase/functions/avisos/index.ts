const SB = Deno.env.get("SUPABASE_URL");
const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

// Volver a Ti · función «avisos»: envía notificaciones al móvil (Web Push).
// Sin librerías externas: solo fetch y WebCrypto, para que arranque rápido.
// - GET o {tipo:"clave"}        → comprobar que funciona y devolver la clave pública
// - {tipo:"prueba"}             → aviso de prueba a quien la llama (sesión iniciada)
// - {tipo:"nuevo", ids, cuerpo} → solo el Dr. Adam: avisa a esas personas
// - {tipo:"diario"}             → solo el reloj de la base de datos (cabecera x-clave, cada 5 min): recordatorio diario, aviso el día antes de cada cita
//                                  y, al Dr. Adam, 3 h 30 min antes de cada sesión: «envíale el recordatorio por WhatsApp»;
//                                  y a las 10:00 de su hora, quién se está enfriando (5 días sin entrar o el ánimo bajo).
//                                  También trae las citas de su Google Calendar a la app de cada persona.
// - {tipo:"calendario"}         → solo el Dr. Adam: sincronizar su Google Calendar ahora y ver el resultado

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-clave", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const resp = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const enc = new TextEncoder();

// ---------- base de datos (REST con la clave de servicio) ----------
async function rest(path, { method = "GET", body, prefer } = {}) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { method, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(10000),
    headers: { apikey: SR, Authorization: `Bearer ${SR}`, "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(`db ${r.status}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}

// ---------- utilidades ----------
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64u = s => { s = s.replace(/-/g, "+").replace(/_/g, "/"); s += "=".repeat((4 - s.length % 4) % 4); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const unir = (...ps) => { const out = new Uint8Array(ps.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of ps) { out.set(p, o); o += p.length; } return out; };
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}

// ---------- claves VAPID (se crean solas la primera vez) ----------
let CFG = null;
async function config() {
  if (CFG) return CFG;
  const [row] = await rest("push_config?id=eq.1&select=*");
  if (row?.vapid_public && String(row.vapid_private || "").startsWith("{")) {
    CFG = { ...row, priv: await crypto.subtle.importKey("jwk", JSON.parse(row.vapid_private), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]) };
    return CFG;
  }
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const publica = b64u(await crypto.subtle.exportKey("raw", kp.publicKey));
  const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  await rest("push_config?id=eq.1", { method: "PATCH", body: { vapid_public: publica, vapid_private: JSON.stringify(jwk) } });
  CFG = { ...row, vapid_public: publica, priv: kp.privateKey };
  return CFG;
}

async function jwtVapid(aud, cfg) {
  const h = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const c = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://app.dradamarevalo.com" })));
  const firma = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cfg.priv, enc.encode(`${h}.${c}`));
  return `${h}.${c}.${b64u(firma)}`;
}

// Cifrado aes128gcm (RFC 8291)
async function cifrar(sub, texto) {
  const uaPub = deB64u(sub.p256dh), auth = deB64u(sub.auth);
  const local = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, local.privateKey, 256));
  const ikm = await hkdf(auth, shared, unir(enc.encode("WebPush: info\0"), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const k = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, k, unir(enc.encode(texto), new Uint8Array([2]))));
  return unir(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([asPub.length]), asPub, ct);
}

async function enviarUno(sub, datos, cfg) {
  const u = new URL(sub.endpoint);
  const r = await fetch(sub.endpoint, { method: "POST", body: await cifrar(sub, JSON.stringify(datos)), signal: AbortSignal.timeout(10000),
    headers: { TTL: "86400", Urgency: "normal", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream",
      Authorization: `vapid t=${await jwtVapid(u.origin, cfg)}, k=${cfg.vapid_public}` } });
  if (r.status === 404 || r.status === 410) await rest(`push_subs?id=eq.${sub.id}`, { method: "DELETE" });
  if (!r.ok) console.log("push", r.status, (await r.text()).slice(0, 200));
  return r.ok;
}
async function enviar(subs, cuerpo, url = "/", tag) {
  const cfg = await config(); let n = 0;
  for (const s of subs || []) { try { if (await enviarUno(s, { titulo: "Volver a Ti", cuerpo, url, ...(tag ? { tag } : {}) }, cfg)) n++; } catch (e) { console.log("error push", String(e)); } }
  return n;
}

async function usuario(req) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const r = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: SR, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000) });
  return r.ok ? await r.json() : null;
}
const inList = ids => `(${ids.map(i => `"${String(i).replace(/[^0-9a-f-]/gi, "")}"`).join(",")})`;

// ---------- calendario: inicio ----------
// Trae las citas del Google Calendar del Dr. Adam (su «dirección secreta en formato iCal») a la app de cada persona.
// Una cita es de una persona si la invitó con su correo o si el título lleva su nombre (como está en su ficha).
// Si la cita se mueve, cambia o se borra en Google Calendar, también cambia en la app.
const CAL_DIAS = 90;
function icalUrl(u) {
  u = String(u || "").trim().replace(/^webcal:\/\//i, "https://");
  try { const x = new URL(u); return x.protocol === "https:" && /(^|\.)(calendar\.google\.com|google\.com|outlook\.live\.com|outlook\.office365\.com|icloud\.com)$/i.test(x.hostname) ? x.href : ""; } catch (_) { return ""; }
}
const sinAcentos = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9@.]+/g, " ").trim();
function lineasIcal(txt) {
  const out = [];
  for (const l of String(txt).replace(/\r\n/g, "\n").split("\n")) { if (/^[ \t]/.test(l) && out.length) out[out.length - 1] += l.slice(1); else if (l) out.push(l); }
  return out.map(l => { const i = l.indexOf(":"); if (i < 0) return null; const cab = l.slice(0, i).split(";"); const params = {};
    cab.slice(1).forEach(x => { const [k, v] = x.split("="); params[k.toUpperCase()] = (v || "").replace(/^"|"$/g, ""); });
    return { k: cab[0].toUpperCase(), params, v: l.slice(i + 1) }; }).filter(Boolean);
}
const desesc = v => String(v || "").replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");
// Hora local de una zona → instante UTC (sin librerías)
function offsetZona(tz, ms) {
  try { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ms; } catch (_) { return 0; }
}
function aUtc(campos, tz) {
  const [y, mo, d, h = 0, mi = 0, se = 0] = campos; const loc = Date.UTC(y, mo - 1, d, h, mi, se);
  if (!tz) return loc; let t = loc - offsetZona(tz, loc); t = loc - offsetZona(tz, t); return t;
}
function leerFecha(prop, tzDef) {
  if (!prop) return null; const m = String(prop.v).match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/); if (!m) return null;
  const c = [+m[1], +m[2], +m[3]]; if (!m[4]) return { diaEntero: true, campos: c };
  c.push(+m[4], +m[5], +m[6]); const tz = m[7] ? "" : (prop.params.TZID || tzDef || "");
  return { campos: c, tz: m[7] ? "UTC" : tz, ms: m[7] ? Date.UTC(c[0], c[1] - 1, c[2], c[3], c[4], c[5]) : aUtc(c, tz) };
}
function leerIcal(txt) {
  const L = lineasIcal(txt); const tzCal = (L.find(x => x.k === "X-WR-TIMEZONE") || {}).v || "";
  const evs = []; let e = null, prof = 0;
  for (const x of L) {
    if (x.k === "BEGIN") { if (x.v === "VEVENT" && !e) { e = { props: [] }; prof = 0; } else if (e) prof++; continue; }
    if (x.k === "END") { if (e && x.v === "VEVENT" && prof === 0) { evs.push(e); e = null; } else if (e) prof--; continue; }
    if (e && prof === 0) e.props.push(x);
  }
  return { tzCal, eventos: evs.map(ev => { const g = k => ev.props.find(p => p.k === k), todas = k => ev.props.filter(p => p.k === k);
    return { uid: (g("UID") || {}).v || "", inicio: leerFecha(g("DTSTART"), tzCal), recId: leerFecha(g("RECURRENCE-ID"), tzCal),
      titulo: desesc((g("SUMMARY") || {}).v), desc: desesc((g("DESCRIPTION") || {}).v), lugar: desesc((g("LOCATION") || {}).v),
      conf: (g("X-GOOGLE-CONFERENCE") || {}).v || "", estado: ((g("STATUS") || {}).v || "").toUpperCase(), rrule: (g("RRULE") || {}).v || "",
      exdates: todas("EXDATE").flatMap(p => p.v.split(",").map(v => leerFecha({ v, params: p.params }, tzCal)?.ms)).filter(Boolean),
      correos: todas("ATTENDEE").map(p => (p.v.replace(/^mailto:/i, "") || p.params.EMAIL || "").toLowerCase()) }; }) };
}
// Repeticiones (cada día / semana / mes) dentro de la ventana, conservando la hora local aunque cambie el horario de verano
function repeticiones(ev, desde, hasta) {
  const i = ev.inicio; if (!i || i.diaEntero) return [];
  if (!ev.rrule) return [i.ms];
  const R = Object.fromEntries(ev.rrule.split(";").map(x => x.split("=")).map(([k, v]) => [k.toUpperCase(), v]));
  const paso = Math.max(1, +(R.INTERVAL || 1)), max = R.COUNT ? +R.COUNT : 1e9;
  const hastaR = R.UNTIL ? leerFecha({ v: R.UNTIL, params: {} }, "UTC")?.ms ?? Infinity : Infinity;
  const DIAS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"], porDia = R.BYDAY ? R.BYDAY.split(",").map(d => DIAS.indexOf(d.replace(/^[+-]?\d+/, ""))).filter(n => n >= 0) : null;
  const [y, mo, d, h, mi, se] = i.campos, base = Date.UTC(y, mo - 1, d), out = []; let n = 0;
  for (let k = 0; k < 20000 && n < max; k++) {
    let dias = [];
    if (R.FREQ === "DAILY") dias = [base + k * paso * 864e5];
    else if (R.FREQ === "WEEKLY") { const semana = base - new Date(base).getUTCDay() * 864e5 + k * paso * 7 * 864e5;
      dias = (porDia || [new Date(base).getUTCDay()]).sort().map(wd => semana + wd * 864e5).filter(t => t >= base); }
    else if (R.FREQ === "MONTHLY") { const f = new Date(Date.UTC(y, mo - 1 + k * paso, d)); if (f.getUTCDate() === d) dias = [f.getTime()]; }
    else return [i.ms];
    let fuera = false;
    for (const t of dias) { const f = new Date(t), ms = aUtc([f.getUTCFullYear(), f.getUTCMonth() + 1, f.getUTCDate(), h, mi, se], i.tz === "UTC" ? "" : i.tz);
      if (ms > hastaR || n >= max) { fuera = true; break; } n++;
      if (ms > hasta) { fuera = true; break; }
      if (ms >= desde && !ev.exdates.includes(ms)) out.push(ms); }
    if (fuera) break;
  }
  return out;
}
const URL_RE = /https:\/\/[^\s<>"')]+/g;
function enlaceDe(ev) {
  const urls = [ev.conf, ...(`${ev.lugar}\n${ev.desc}`.match(URL_RE) || [])].filter(Boolean);
  return urls.find(u => /zoom\.us|meet\.google\.com|teams\.microsoft\.com|whereby\.com|webex\.com/i.test(u)) || urls[0] || "";
}
function lugarDe(ev, enlace) {
  if (ev.lugar && !/^https?:\/\//i.test(ev.lugar.trim())) return ev.lugar.trim().slice(0, 120);
  return /meet\.google/i.test(enlace) ? "Google Meet" : /zoom\.us/i.test(enlace) ? "Zoom" : /teams\.microsoft/i.test(enlace) ? "Teams" : "";
}
// De quién es: correo invitado o, si no, su nombre en el título («Sesión Laura», «Laura Gómez», «Gómez, Laura»).
// Basta el nombre de pila si nadie más lo tiene; si dos personas se llaman igual, gana la que tenga más palabras
// de su nombre en el título (p. ej. el apellido). Si sigue habiendo empate, no se adivina: queda «sin persona».
function personaDe(ev, personas, correoAdam) {
  const cs = ev.correos.filter(c => c && c !== correoAdam);
  for (const c of cs) { const p = personas.find(x => (x.email || "").toLowerCase() === c); if (p) return p; }
  const tit = ` ${sinAcentos(`${ev.titulo}`)} `;
  const tiene = w => w.length >= 2 && tit.includes(` ${w} `);
  let mejor = [], max = 0;
  for (const x of personas) {
    const ws = sinAcentos(x.nombre).split(" ").filter(Boolean); if (!ws.length || !tiene(ws[0])) continue; // su nombre de pila tiene que estar
    const n = ws.filter(tiene).length;
    if (n > max) { max = n; mejor = [x]; } else if (n === max) mejor.push(x);
  }
  return mejor.length === 1 ? mejor[0] : null;
}
// Sincroniza. personas = perfiles activas {id,nombre,email}; actuales = sesiones con gcal_uid; devuelve los cambios a hacer
function planCalendario(txt, personas, actuales, ahora, correoAdam = "") {
  const { tzCal, eventos } = leerIcal(txt);
  const desde = ahora - 12 * 36e5, hasta = ahora + CAL_DIAS * 864e5;
  const cambios = new Map(); // id del modificado: uid|inicio original → evento
  for (const ev of eventos) if (ev.recId && ev.recId.ms) cambios.set(`${ev.uid}|${ev.recId.ms}`, ev);
  const vistas = new Map(), sinDueno = [];
  for (const ev of eventos) {
    if (ev.recId) continue;
    for (const ms of repeticiones(ev, desde - 7 * 864e5, hasta)) {
      const clave = ev.rrule ? `${ev.uid}|${ms}` : ev.uid; const real = cambios.get(`${ev.uid}|${ms}`) || ev;
      const inicio = real === ev ? ms : real.inicio?.ms; if (!inicio || inicio < desde || inicio > hasta) continue;
      const p = personaDe(real, personas, correoAdam);
      if (!p) { if (inicio > ahora && inicio < ahora + 21 * 864e5 && real.estado !== "CANCELLED") sinDueno.push({ titulo: real.titulo.slice(0, 80), fecha: new Date(inicio).toISOString() }); continue; }
      const enlace = enlaceDe(real);
      vistas.set(clave, { gcal_uid: clave, clienta_id: p.id, fecha: new Date(inicio).toISOString(), enlace, lugar: lugarDe(real, enlace), zona: real.inicio?.tz && real.inicio.tz !== "UTC" ? real.inicio.tz : tzCal, cancelada: real.estado === "CANCELLED" });
    }
  }
  const nuevas = [], cambiar = [];
  for (const v of vistas.values()) {
    const a = actuales.find(x => x.gcal_uid === v.gcal_uid);
    if (!a) { if (!v.cancelada && Date.parse(v.fecha) > ahora) nuevas.push(v); continue; }
    if (a.estado !== "programada") continue; // ya realizada o cancelada a mano: no se toca
    const upd = {};
    if (v.cancelada) upd.estado = "cancelada";
    if (Date.parse(a.fecha) !== Date.parse(v.fecha)) upd.fecha = v.fecha;
    for (const k of ["clienta_id", "enlace", "lugar", "zona"]) if (v[k] && a[k] !== v[k]) upd[k] = v[k];
    if (Object.keys(upd).length) cambiar.push({ id: a.id, upd });
  }
  // Borradas de Google Calendar (o ya sin su nombre): se cancelan en la app, solo las futuras
  if (eventos.length) for (const a of actuales) if (a.estado === "programada" && Date.parse(a.fecha) > ahora && Date.parse(a.fecha) <= hasta && !vistas.has(a.gcal_uid)) cambiar.push({ id: a.id, upd: { estado: "cancelada" } });
  return { nuevas, cambiar, sinDueno: sinDueno.slice(0, 15), eventos: eventos.length };
}
async function sincronizarCalendario(forzar = false) {
  const [cal] = (await rest("calendario?id=eq.1&select=*").catch(() => null)) || [];
  const url = icalUrl(cal?.ical); if (!url) return null;
  if (!forzar && cal.ultima && Date.now() - Date.parse(cal.ultima) < 9 * 6e4) return null; // cada 10 minutos basta
  let res;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) }); const txt = await r.text();
    if (!r.ok || !/BEGIN:VCALENDAR/.test(txt)) throw new Error(r.status === 404 ? "Google no encuentra ese calendario. Revisa que copiaste la dirección secreta completa." : "No se pudo leer el calendario.");
    const personas = (await rest("perfiles?estado=eq.activa&select=id,nombre,email")) || [];
    const adms = ((await rest("admins?select=user_id")) || []).map(a => a.user_id);
    const correoAdam = adms.length ? String(((await rest(`perfiles?id=eq.${adms[0]}&select=email`)) || [])[0]?.email || "").toLowerCase() : "";
    const actuales = (await rest("sesiones?gcal_uid=not.is.null&select=id,clienta_id,fecha,enlace,lugar,zona,estado,gcal_uid")) || [];
    const plan = planCalendario(txt, personas.filter(p => !adms.includes(p.id)), actuales, Date.now(), correoAdam);
    for (const n of plan.nuevas) { const { cancelada, ...fila } = n; await rest("sesiones", { method: "POST", body: { ...fila, estado: "programada" }, prefer: "return=minimal" }); }
    for (const c of plan.cambiar) await rest(`sesiones?id=eq.${c.id}`, { method: "PATCH", body: c.upd, prefer: "return=minimal" });
    // Aviso discreto a quien tiene una cita nueva
    const ids = [...new Set(plan.nuevas.map(n => n.clienta_id))];
    if (ids.length) { const subs = ((await rest(`push_subs?clienta_id=in.${inList(ids)}&select=*`)) || []).filter(s => s.novedades !== false); await enviar(subs, "Tienes una nueva cita en tu espacio."); }
    res = { ok: true, eventos: plan.eventos, nuevas: plan.nuevas.length, cambios: plan.cambiar.length, sin_dueno: plan.sinDueno };
  } catch (e) { res = { ok: false, error: String(e.message || e).slice(0, 200) }; }
  await rest("calendario?id=eq.1", { method: "PATCH", body: { ultima: new Date().toISOString(), resultado: res }, prefer: "return=minimal" });
  return res;
}
// ---------- calendario: fin ----------

// ---------- enfriamiento: inicio
// Quién se está enfriando: 5 días o más sin entrar, o el ánimo bajo (dos días de los últimos cinco, o ayer u hoy).
function diaMenos(dia, n) { return new Date(Date.parse(dia + "T12:00:00Z") - n * 864e5).toISOString().slice(0, 10); }
function planEnfriamiento(personas, bajos, ahora, diaA) {
  const L = [];
  for (const p of personas) {
    const b = bajos.filter(a => a.clienta_id === p.id && a.dia >= diaMenos(diaA, 4)).map(a => a.dia).sort();
    if (b.length >= 2 || (b.length && b[b.length - 1] >= diaMenos(diaA, 1))) { L.push({ id: p.id, nombre: p.nombre, motivo: "animo", tipo: "frio-animo", dia: diaA }); continue; }
    if (p.ultima_visita && Date.parse(p.ultima_visita) <= ahora - 5 * 864e5) L.push({ id: p.id, nombre: p.nombre, motivo: "dias", tipo: "frio", dia: String(p.ultima_visita).slice(0, 10) });
  }
  return L;
}
// El aviso al teléfono del Dr. Adam: solo el nombre de pila, nunca el motivo (no sale en la pantalla bloqueada si marcó un día difícil)
function textoEnfriamiento(L) {
  const n = x => String(x.nombre || "").trim().split(" ")[0] || "Una persona";
  if (!L.length) return null;
  if (L.length === 1) return { cuerpo: `${n(L[0])}: quizá le venga bien saber de ti. Toca aquí para escribirle por WhatsApp.`, url: `/?acercarse=${L[0].id}` };
  const nom = L.length === 2 ? `${n(L[0])} y ${n(L[1])}` : `${L.slice(0, 2).map(n).join(", ")} y ${L.length === 3 ? "una persona más" : (L.length - 2) + " personas más"}`;
  return { cuerpo: `${nom}: quizá les venga bien saber de ti. Toca aquí para verlas en «Mi día».`, url: "/?acercarse=todas" };
}
// ---------- enfriamiento: fin
async function avisarEnfriamiento(subsAdam, admins, dA, ahora) {
  try { await rest("push_log", { method: "POST", body: { clienta_id: subsAdam[0].clienta_id, dia: dA, tipo: "enfrian" }, prefer: "return=minimal" }); } catch (_) { return 0; } // ya revisado hoy
  const personas = ((await rest("perfiles?estado=eq.activa&select=id,nombre,ultima_visita,origen")) || []).filter(p => !admins.has(p.id) && p.origen !== "app");
  const bajos = (await rest(`animo?dia=gte.${diaMenos(dA, 5)}&nivel=lte.2&select=clienta_id,dia`)) || [];
  const yaAnimo = new Set(((await rest(`push_log?tipo=eq.frio-animo&dia=gte.${diaMenos(dA, 5)}&select=clienta_id`)) || []).map(x => x.clienta_id));
  const nuevos = [];
  for (const x of planEnfriamiento(personas, bajos, ahora, dA)) {
    if (x.tipo === "frio-animo" && yaAnimo.has(x.id)) continue; // de su ánimo, como mucho un aviso cada cinco días
    try { await rest("push_log", { method: "POST", body: { clienta_id: x.id, dia: x.dia, tipo: x.tipo }, prefer: "return=minimal" }); } catch (_) { continue; } // ya avisado
    nuevos.push(x);
  }
  const t = textoEnfriamiento(nuevos); if (!t) return 0;
  return await enviar(subsAdam, t.cuerpo, t.url, "enfrian-" + dA);
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    let body = {};
    if (req.method === "POST") { try { body = await req.json(); } catch (_) {} }
    if (req.method === "GET" || body.tipo === "clave") { const cfg = await config(); return resp({ ok: true, publica: cfg.vapid_public }); }

    if (body.tipo === "prueba") {
      const u = await usuario(req); if (!u) return resp({ error: "sin sesión" }, 401);
      const subs = await rest(`push_subs?clienta_id=eq.${u.id}&select=*`);
      return resp({ enviados: await enviar(subs, "Así te llegarán los avisos de Volver a Ti. Nunca muestran lo que escribes.") });
    }

    if (body.tipo === "nuevo") {
      const u = await usuario(req); if (!u) return resp({ error: "sin sesión" }, 401);
      const adm = await rest(`admins?user_id=eq.${u.id}&select=user_id`);
      if (!adm?.length) return resp({ error: "no permitido" }, 403);
      const ids = (body.ids || []).slice(0, 500); if (!ids.length) return resp({ enviados: 0 });
      // Quien pausó los avisos de contenido nuevo no los recibe (salvo el aviso de que su espacio está listo)
      const subs = ((await rest(`push_subs?clienta_id=in.${inList(ids)}&select=*`)) || []).filter(s => body.importante || s.novedades !== false);
      return resp({ enviados: await enviar(subs, String(body.cuerpo || "Tienes algo nuevo en tu espacio.").slice(0, 200)) });
    }

    if (body.tipo === "calendario") {
      const u = await usuario(req); if (!u) return resp({ error: "sin sesión" }, 401);
      const adm = await rest(`admins?user_id=eq.${u.id}&select=user_id`);
      if (!adm?.length) return resp({ error: "no permitido" }, 403);
      return resp((await sincronizarCalendario(true)) || { ok: false, error: "Falta pegar la dirección secreta de tu Google Calendar." });
    }

    if (body.tipo === "diario") {
      const cfg = await config();
      if (req.headers.get("x-clave") !== cfg.clave) return resp({ error: "no permitido" }, 403);
      const ahora = Date.now(); const porPersona = {};
      const todas = (await rest("push_subs?select=*")) || [];
      const admins = new Set(((await rest("admins?select=user_id")) || []).map(a => a.user_id));
      let total = 0;
      try { await sincronizarCalendario(); } catch (e) { console.log("calendario", String(e)); } // primero las citas nuevas de Google Calendar
      // Al Dr. Adam: 3 h 30 min antes de cada sesión, un aviso para enviarle el recordatorio por WhatsApp (una sola vez por sesión).
      const subsAdam = todas.filter(s => admins.has(s.clienta_id));
      if (subsAdam.length) {
        const desde = new Date(ahora).toISOString(), hasta = new Date(ahora + 210 * 60000).toISOString();
        const proximas = (await rest(`sesiones?estado=eq.programada&fecha=gt.${encodeURIComponent(desde)}&fecha=lte.${encodeURIComponent(hasta)}&select=*&order=fecha`)) || [];
        for (const c of proximas) {
          if (c.recordado) continue; // ya se lo envió
          const [p] = (await rest(`perfiles?id=eq.${c.clienta_id}&select=nombre,estado`)) || [];
          if (p?.estado !== "activa") continue;
          try { await rest("push_log", { method: "POST", body: { clienta_id: c.clienta_id, dia: c.fecha.slice(0, 10), tipo: "wa:" + c.id }, prefer: "return=minimal" }); } catch (_) { continue; } // ya avisado
          const off = subsAdam[0].tz_offset || 0, h = new Date(Date.parse(c.fecha) - off * 60000).toISOString().slice(11, 16);
          const nombre = String(p?.nombre || "").trim().split(" ")[0] || "Una persona";
          total += await enviar(subsAdam, `${nombre}: su sesión es ${new Date(Date.parse(c.fecha) - off * 60000).toISOString().slice(0, 10) === new Date(ahora - off * 60000).toISOString().slice(0, 10) ? "hoy" : "mañana"} a las ${h}. Toca aquí para enviarle el recordatorio por WhatsApp.`, `/?recordar=${c.id}`, "recordar-" + c.id);
        }
      }
      // Al Dr. Adam, una vez al día a las 10:00 de su hora: quién se está enfriando, con un toque para escribirle por WhatsApp.
      if (subsAdam.length) {
        const locA = new Date(ahora - (subsAdam[0].tz_offset || 0) * 60000);
        if (locA.getUTCHours() === 10) { try { total += await avisarEnfriamiento(subsAdam, admins, locA.toISOString().slice(0, 10), ahora); } catch (e) { console.log("enfriamiento", String(e)); } }
      }
      for (const s of todas) {
        if (admins.has(s.clienta_id)) continue; // los avisos de ellas no son para el Dr. Adam
        const loc = new Date(ahora - (s.tz_offset || 0) * 60000);
        (porPersona[s.clienta_id] ||= { dia: loc.toISOString().slice(0, 10), hora: loc.getUTCHours(), subs: [] }).subs.push(s);
      }
      for (const [id, { dia, hora, subs }] of Object.entries(porPersona)) {
        const [p] = await rest(`perfiles?id=eq.${id}&select=estado,origen`);
        if (p?.origen === "app") {
          // App general: un aviso suave a su hora de mañana y otro a su hora de noche (elegidas en la bienvenida)
          const [b] = (await rest(`perfil_bienestar?user_id=eq.${id}&select=hora_manana,hora_noche`)) || [];
          const hm = parseInt(String(b?.hora_manana ?? "08"), 10), hn = parseInt(String(b?.hora_noche ?? "22"), 10);
          const tipo = hora === hm ? "manana" : hora === hn ? "noche" : null;
          if (!tipo) continue;
          try { await rest("push_log", { method: "POST", body: { clienta_id: id, dia, tipo }, prefer: "return=minimal" }); } catch (_) { continue; } // ya avisada
          const cuerpo = tipo === "manana" ? "Buenos días. Tu momento de hoy te espera: unos minutos para ti." : "Antes de dormir: suelta el día con una pausa breve.";
          total += await enviar(subs, cuerpo, "/hoy");
          continue;
        }
        // Acompañamiento 1:1: aviso discreto el día antes de cada cita (desde las 10:00 hasta las 21:00 de su hora, una sola vez).
        // No dice la hora ni el lugar: solo que mañana hay encuentro. La hora y el enlace de Zoom están en su espacio.
        const subsCita = subs.filter(s => s.citas !== false);
        if (subsCita.length && p?.estado === "activa" && hora >= 10 && hora <= 21) {
          const off = subsCita[0].tz_offset || 0;
          const manana = new Date(Date.parse(dia + "T00:00:00Z") + 864e5).toISOString().slice(0, 10);
          const desde = new Date(Date.parse(manana + "T00:00:00Z") + off * 60000).toISOString(), hasta = new Date(Date.parse(desde) + 864e5).toISOString();
          const citas = (await rest(`sesiones?clienta_id=eq.${id}&estado=eq.programada&fecha=gte.${encodeURIComponent(desde)}&fecha=lt.${encodeURIComponent(hasta)}&select=id&limit=1`)) || [];
          if (citas.length) {
            let nueva = true;
            try { await rest("push_log", { method: "POST", body: { clienta_id: id, dia: manana, tipo: "cita" }, prefer: "return=minimal" }); } catch (_) { nueva = false; } // ya avisada
            if (nueva) total += await enviar(subsCita, "Mañana nos vemos. La hora y el enlace para entrar te esperan en tu espacio.");
          }
        }
        // Recordatorio personal: solo a su hora elegida y si no lo pausó
        const suyas = subs.filter(s => s.recordatorio !== false && hora === (s.hora ?? 9)); if (!suyas.length) continue;
        if (p?.estado !== "activa") continue;
        try { await rest("push_log", { method: "POST", body: { clienta_id: id, dia, tipo: "diario" }, prefer: "return=minimal" }); } catch (_) { continue; } // ya avisada hoy
        const hechas = await rest(`registros?clienta_id=eq.${id}&dia=eq.${dia}&select=id&limit=1`); if (hechas?.length) continue;
        const prs = (await rest(`practicas?clienta_id=eq.${id}&activa=eq.true&select=desde`)) || [];
        const cuerpo = prs.some(x => x.desde === dia) ? "Hoy se abre un tema nuevo para ti." : prs.some(x => !x.desde || x.desde === dia) ? "Tu práctica de hoy ya está disponible." : "¿Cómo te encuentras hoy? Tu espacio te espera.";
        total += await enviar(suyas, cuerpo);
      }
      return resp({ enviados: total });
    }
    return resp({ error: "tipo desconocido" }, 400);
  } catch (e) {
    console.log("error", String(e));
    return resp({ error: String(e).slice(0, 300) }, 500);
  }
});
