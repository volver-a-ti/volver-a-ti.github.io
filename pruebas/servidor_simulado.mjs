// Servidor local de pruebas: sirve la app y simula Supabase (base de datos, cuentas y archivos) en memoria.
// Las reglas de quién ve qué imitan las de esquema.sql. Solo para pruebas en local; no se publica nada.
// Uso: node pruebas/servidor_simulado.mjs [puerto]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PUERTO = +(process.argv[2] || 8787);
const ahora = () => new Date().toISOString();
const uid = () => crypto.randomUUID();
const hoyUTC = () => new Date().toISOString().slice(0, 10);

// Columnas y valores por defecto de cada tabla (como en esquema.sql + migraciones)
const DEF = {
  perfiles: () => ({ nombre: "", email: null, telefono: null, estado: "pendiente", ultima_visita: null, creado: ahora(), bienvenida: null }),
  ajustes: () => ({}),
  temas: () => ({ descripcion: "", estado: "abriendo", orden: null, para_ti: "", abre: null, creado: ahora() }),
  sesiones: () => ({ lugar: "", enlace: "", estado: "programada", comentario: "", tarea: "", nota_clienta: "", creado: ahora() }),
  recursos: () => ({ texto: "", url: "", archivo: "", visto: false, respuesta: null, respuesta_fecha: null, favorito: false, creado: ahora() }),
  recordatorios: () => ({ fecha: null, hecho: false, creado: ahora() }),
  practicas: () => ({ descripcion: "", url: "", activa: true, desde: null, favorito: false, duracion: "", recurso_id: null, creado: ahora() }),
  registros: () => ({ dia: hoyUTC(), sentir: "", nota: "", creado: ahora() }),
  animo: () => ({ dia: hoyUTC(), nivel: null, palabra: "", creado: ahora() }),
  notas: () => ({ compartida: false, respuesta: null, respuesta_fecha: null, audio: "", creado: ahora() }),
  comidas: () => ({ dia: hoyUTC(), sentir: "", creado: ahora() }),
  emergencias: () => ({ mensaje: "", atendida: false, creado: ahora() }),
  notas_privadas: () => ({ creado: ahora() }),
  motivacion: () => ({ clienta_id: null, dia: hoyUTC(), tipo: "frase", creado: ahora() }),
  biblioteca: () => ({ descripcion: "", enlace: "", practicas: [], acuerdo: "", nota: "", creado: ahora() }),
  materiales: () => ({ tipo: "audio", texto: "", url: "", archivo: "", publico: false, categoria: "", orden: 0, duracion: "", creado: ahora() }),
  admins: () => ({}),
  push_subs: () => ({ tz_offset: 0, hora: 9, creado: ahora() }),
  seguimientos: () => ({ tipo: "seguimiento", sesion_id: null, proxima_id: null, tema: "", acuerdo: "", nota: "", practica_id: null, recurso_id: null, publicado: ahora(), creado: ahora() }),
};
const UNICOS = { registros: [["practica_id", "dia"]], animo: [["clienta_id", "dia"]], push_subs: [["endpoint"]], seguimientos: [["sesion_id"]] };
const PK = { admins: "user_id" };

let DB, USERS, FILES, OPCIONES;
function sembrar() {
  DB = Object.fromEntries(Object.keys(DEF).map(t => [t, []]));
  USERS = []; FILES = {}; OPCIONES = { confirmarCorreo: false, correos: [] };
  const adam = { id: "aaaaaaaa-0000-4000-8000-000000000001", email: "adam@prueba.test", password: "clave-adam-123", nombre: "Adam" };
  USERS.push(adam); DB.perfiles.push({ ...DEF.perfiles(), id: adam.id, nombre: "Adam", email: adam.email, estado: "activa" }); DB.admins.push({ user_id: adam.id });
  DB.ajustes.push({ id: 1, whatsapp: "https://wa.me/message/PRUEBA", bienvenida: "", texto_emergencia: "", bienvenida_material: null, plazo_respuesta: "" });
  const lect = (titulo, categoria, orden, texto) => DB.materiales.push({ ...DEF.materiales(), id: uid(), tipo: "lectura", titulo, categoria, publico: true, orden, texto });
  lect("Volver a ti empieza aquí", "Para empezar", 1, "Si estás leyendo esto, ya tomaste una decisión importante: dedicarte un espacio a ti. ".repeat(12) + "\n\nDr. Adam Arévalo");
  lect("La culpa que no es tuya", "Amor propio", 2, "Una de las cargas que más escucho en las mujeres que acompaño es la culpa. ".repeat(10));
  lect("Respirar cuando todo pesa", "Calma", 4, "Cuando el día se vuelve pesado, la respiración es un recurso que siempre llevas contigo. ".repeat(6));
  DB.materiales.push({ ...DEF.materiales(), id: uid(), tipo: "pdf", titulo: "Guía de límites (PDF)", categoria: "Límites", publico: false, archivo: "biblioteca/guia-limites.pdf", duracion: "4 páginas" });
  FILES["biblioteca/guia-limites.pdf"] = { tipo: "application/pdf" };
  const pl = (titulo, acuerdo, nota, pr) => DB.biblioteca.push({ ...DEF.biblioteca(), id: uid(), titulo, acuerdo, nota, practicas: [pr] });
  pl("Límites", "Esta semana vas a decir un «no» pequeño, sin justificarte, y vas a observar qué sientes después.", "Te propongo este ejercicio porque en la sesión vimos cuánto te cuesta ponerte en primer lugar, {nombre}.", { tipo: "tarea", titulo: "Un «no» pequeño", duracion: "5 min al día", descripcion: "Elige una situación sencilla en la que normalmente dirías que sí sin pensarlo. Responde con calma: «Ahora no puedo»." });
  pl("Ruptura", "Cada noche vas a escribir tres líneas sobre lo que sentiste ese día.", "Te pido esto porque necesitas un espacio diario para lo que sientes.", { tipo: "tarea", titulo: "Tres líneas antes de dormir", duracion: "5 min" });
  pl("Culpa", "Cada vez que aparezca la culpa, te preguntas de quién es esa voz.", "Te propongo este ejercicio porque apareció una culpa que no te corresponde.", { tipo: "tarea", titulo: "¿De quién es esta voz?", duracion: "3 min" });
  pl("Autoestima", "Cada día vas a anotar una cosa que hiciste bien y que nadie vio.", "Te propongo este ejercicio porque tiendes a pasar por alto lo que ya logras.", { tipo: "tarea", titulo: "Lo que nadie vio", duracion: "3 min al día" });
}
sembrar();

// ---------- reglas de acceso (como esquema.sql) ----------
const esAdmin = u => !!u && DB.admins.some(a => a.user_id === u);
const SOLO_ADAM_ESCRIBE = ["temas", "sesiones", "recursos", "practicas", "recordatorios", "seguimientos"];
const ELLA_ESCRIBE = ["registros", "animo", "comidas", "emergencias"];
function puedeVer(t, r, u) {
  if (!u) return false;
  if (t === "perfiles") return r.id === u || esAdmin(u);
  if (t === "admins") return r.user_id === u;
  if (t === "ajustes") return true;
  if (t === "notas") return r.clienta_id === u || (esAdmin(u) && r.compartida);
  if (t === "notas_privadas" || t === "biblioteca") return esAdmin(u);
  if (t === "materiales") return esAdmin(u) || r.publico;
  if (t === "motivacion") return r.clienta_id == null || r.clienta_id === u || esAdmin(u);
  return r.clienta_id === u || esAdmin(u);
}
function puedeEscribir(t, r, u, op) {
  if (!u) return false;
  if (t === "perfiles") return op !== "insert" && (r.id === u || esAdmin(u)) && (op !== "delete" || esAdmin(u));
  if (t === "notas") return r.clienta_id === u;
  if (SOLO_ADAM_ESCRIBE.includes(t) || ["notas_privadas", "biblioteca", "materiales", "motivacion", "ajustes"].includes(t)) return esAdmin(u);
  if (ELLA_ESCRIBE.includes(t)) return r.clienta_id === u || esAdmin(u);
  if (t === "push_subs") return r.clienta_id === u;
  return false;
}
const verArchivo = (n, u) => { if (!u) return false; const p = n.split("/");
  if (p[0] === u) return true;
  if (p[0] === "biblioteca") return esAdmin(u) || DB.materiales.some(m => m.archivo === n && m.publico);
  if (!esAdmin(u)) return false;
  return p[1] !== "voz" || DB.notas.some(x => x.audio === n && x.compartida); };
const subirArchivo = (n, u) => esAdmin(u) || (n.split("/")[0] === u && n.split("/")[1] === "voz");

// ---------- motor de consultas ----------
function pasa(r, f) {
  const v = r[f.c];
  switch (f.op) {
    case "eq": return String(v) === String(f.v);
    case "neq": return String(v) !== String(f.v);
    case "gte": return v != null && String(v) >= String(f.v);
    case "lte": return v != null && String(v) <= String(f.v);
    case "in": return f.v.map(String).includes(String(v));
    case "is": return f.v === null ? v == null : v === f.v;
    case "notis": return f.v === null ? v != null : v !== f.v;
    case "or": return f.v.some(g => pasa(r, g));
  }
  return true;
}
function parsearOr(s) { return s.split(",").map(x => { const [c, op, ...rest] = x.split("."); const v = rest.join("."); return { c, op, v: op === "is" && v === "null" ? null : v }; }); }
function unico(t, fila, excepto) {
  for (const cols of UNICOS[t] || []) {
    if (cols.some(c => fila[c] == null)) continue;
    if (DB[t].some(r => r !== excepto && cols.every(c => String(r[c]) === String(fila[c])))) return `duplicate key value violates unique constraint "${t === "seguimientos" ? "seguimientos_una_por_sesion" : t + "_unico"}"`;
  }
  return null;
}
function ejecutar(Q, u) {
  const t = Q.tabla;
  if (OPCIONES.fallarUnaVez === t && Q.op !== "select") { OPCIONES.fallarUnaVez = null; return { error: { message: "fallo simulado de red" } }; }
  if (!DB[t]) return { error: { message: `relation "${t}" does not exist` } };
  const pk = PK[t] || "id";
  let filas = DB[t].filter(r => Q.filtros.every(f => pasa(r, f)));
  const proyectar = rs => Q.cols && Q.cols !== "*" ? rs.map(r => Object.fromEntries(Q.cols.split(",").map(c => [c.trim(), r[c.trim()]]))) : rs.map(r => ({ ...r }));
  const final = rs => { rs = [...rs];
    for (const o of [...Q.orden].reverse()) rs.sort((a, b) => { const x = a[o.c], y = b[o.c]; if (x == null && y == null) return 0; if (x == null) return o.nullsFirst ? -1 : 1; if (y == null) return o.nullsFirst ? 1 : -1; return (x < y ? -1 : x > y ? 1 : 0) * (o.asc ? 1 : -1); });
    if (Q.limite != null) rs = rs.slice(0, Q.limite);
    rs = proyectar(rs);
    if (Q.single) { if (rs.length > 1) return { error: { message: "varias filas" } }; if (!rs.length && Q.single === "single") return { error: { message: "sin filas" } }; return { data: rs[0] || null }; }
    return { data: rs }; };
  if (Q.op === "select") return final(filas.filter(r => puedeVer(t, r, u)));
  if (Q.op === "insert" || Q.op === "upsert") {
    const nuevas = [];
    for (const fila0 of [].concat(Q.datos)) {
      let fila = { ...fila0 };
      const conf = Q.onConflict ? Q.onConflict.split(",") : [pk];
      const existente = Q.op === "upsert" && DB[t].find(r => conf.every(c => fila[c] != null && String(r[c]) === String(fila[c])));
      if (existente) {
        if (!puedeVer(t, existente, u) || !puedeEscribir(t, { ...existente, ...fila }, u, "update")) return { error: { message: "new row violates row-level security policy", code: "42501" } };
        const err = unico(t, { ...existente, ...fila }, existente); if (err) return { error: { message: err, code: "23505" } };
        Object.assign(existente, fila); nuevas.push(existente); continue;
      }
      fila = { ...DEF[t](), ...(pk === "id" ? { id: uid() } : {}), ...fila };
      if (!puedeEscribir(t, fila, u, "insert")) return { error: { message: "new row violates row-level security policy", code: "42501" } };
      if (DB[t].some(r => String(r[pk]) === String(fila[pk]))) return { error: { message: `duplicate key value violates unique constraint "${t}_pkey"`, code: "23505" } };
      const err = unico(t, fila); if (err) return { error: { message: err, code: "23505" } };
      DB[t].push(fila); nuevas.push(fila);
    }
    return Q.devolver ? final(nuevas) : { data: null };
  }
  if (Q.op === "update") {
    const vis = filas.filter(r => puedeVer(t, r, u) && puedeEscribir(t, r, u, "update"));
    for (const r of vis) {
      const cambio = { ...Q.datos };
      if (t === "perfiles" && !esAdmin(u)) delete cambio.estado;           // proteger_estado
      if (t === "notas" && !esAdmin(u)) { delete cambio.respuesta; delete cambio.respuesta_fecha; }
      const err = unico(t, { ...r, ...cambio }, r); if (err) return { error: { message: err } };
      Object.assign(r, cambio);
    }
    return Q.devolver ? final(vis) : { data: null };
  }
  if (Q.op === "delete") {
    const vis = filas.filter(r => puedeVer(t, r, u) && puedeEscribir(t, r, u, "delete"));
    DB[t] = DB[t].filter(r => !vis.includes(r));
    return Q.devolver ? final(vis) : { data: null };
  }
  return { error: { message: "operación desconocida" } };
}
function rpc(n, a, u) {
  const mia = (t, id) => DB[t].find(r => r.id === id && r.clienta_id === u);
  switch (n) {
    case "registrar_visita": { const p = DB.perfiles.find(x => x.id === u); if (p) p.ultima_visita = ahora(); return {}; }
    case "marcar_visto": { const r = mia("recursos", a.rid); if (r) r.visto = true; return {}; }
    case "marcar_recordatorio": { const r = mia("recordatorios", a.rid); if (r) r.hecho = a.valor; return {}; }
    case "nota_sesion": { const r = mia("sesiones", a.sid); if (r) r.nota_clienta = a.txt; return {}; }
    case "responder_recurso": { const r = mia("recursos", a.rid); if (r) { r.respuesta = a.txt || null; r.respuesta_fecha = ahora(); } return {}; }
    case "favorito_recurso": { const r = mia("recursos", a.rid); if (r) r.favorito = a.valor; return {}; }
    case "favorito_practica": { const r = mia("practicas", a.pid); if (r) r.favorito = a.valor; return {}; }
    case "responder_nota": { if (!esAdmin(u)) return { error: { message: "no permitido" } }; const r = DB.notas.find(x => x.id === a.nid && x.compartida); if (r) { r.respuesta = a.txt; r.respuesta_fecha = ahora(); } return {}; }
    case "admin_eliminar_persona": { if (!esAdmin(u)) return { error: { message: "no permitido" } }; if (a.uid === u || esAdmin(a.uid)) return { error: { message: "no se puede eliminar una cuenta de administración" } };
      USERS = USERS.filter(x => x.id !== a.uid); for (const t of Object.keys(DB)) DB[t] = DB[t].filter(r => r.id !== a.uid && r.clienta_id !== a.uid); return {}; }
    case "admin_cambiar_pass": { if (!esAdmin(u)) return { error: { message: "no permitido" } }; const us = USERS.find(x => x.id === a.uid); if (us) us.password = a.nueva; return {}; }
  }
  return { error: { message: "función desconocida " + n } };
}
function auth(op, a) {
  if (op === "signUp") {
    if (USERS.some(x => x.email === a.email)) return { error: { message: "User already registered" } };
    const us = { id: uid(), email: a.email, password: a.password, confirmado: !OPCIONES.confirmarCorreo };
    USERS.push(us);
    const tel = String(a.options?.data?.telefono || "").replace(/\D/g, "") || null;
    DB.perfiles.push({ ...DEF.perfiles(), id: us.id, nombre: a.options?.data?.nombre || "", email: a.email, telefono: tel });
    return { data: { user: { id: us.id, email: us.email }, session: us.confirmado ? { access_token: us.id, user: { id: us.id, email: us.email } } : null } };
  }
  if (op === "signIn") { const us = USERS.find(x => x.email === a.email && x.password === a.password); if (!us) return { error: { message: "Invalid login credentials" } }; if (!us.confirmado && us.confirmado !== undefined) return { error: { message: "Email not confirmed" } };
    return { data: { session: { access_token: us.id, user: { id: us.id, email: us.email } } } }; }
  if (op === "reset") { OPCIONES.correos.push({ a: a.email, tipo: "recuperar", redirectTo: a.redirectTo, user: USERS.find(x => x.email === a.email)?.id || null }); return { data: {} }; }
  if (op === "updateUser") { const us = USERS.find(x => x.id === a.token); if (!us) return { error: { message: "sin sesión" } }; us.password = a.password; return { data: { user: { id: us.id } } }; }
  if (op === "user") { const us = USERS.find(x => x.id === a.token); return { data: us ? { id: us.id, email: us.email } : null }; }
  return { error: { message: "op auth" } };
}
function almacen(op, a, u) {
  if (op === "upload") { if (!subirArchivo(a.name, u)) return { error: { message: "new row violates row-level security policy" } }; if (FILES[a.name]) return { error: { message: "The resource already exists" } }; FILES[a.name] = { tipo: a.contentType }; return { data: { path: a.name } }; }
  if (op === "copy") { if (!esAdmin(u) || !FILES[a.from]) return { error: { message: "Object not found" } }; if (FILES[a.to]) return { error: { message: "The resource already exists" } }; FILES[a.to] = { ...FILES[a.from] }; return { data: {} }; }
  if (op === "remove") { for (const n of a.names) if (FILES[n] && (esAdmin(u) || (n.split("/")[0] === u && n.split("/")[1] === "voz"))) delete FILES[n]; return { data: [] }; }
  if (op === "list") { if (!esAdmin(u) && a.dir.split("/")[0] !== u) return { data: [] }; const pre = a.dir + "/"; return { data: Object.keys(FILES).filter(n => n.startsWith(pre) && !n.slice(pre.length).includes("/")).map(n => ({ id: n, name: n.slice(pre.length) })) }; }
  if (op === "sign") { if (!FILES[a.name] || !verArchivo(a.name, u)) return { data: null, error: { message: "Object not found" } }; return { data: { signedUrl: `/__archivo?n=${encodeURIComponent(a.name)}` } }; }
}

const TIPOS_MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".css": "text/css" };
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/__mock" && req.method === "POST") {
    let body = ""; for await (const ch of req) body += ch;
    const { tipo, token, q, op, a, n } = JSON.parse(body); const u = USERS.some(x => x.id === token) ? token : null;
    const out = tipo === "db" ? ejecutar(q, u) : tipo === "rpc" ? rpc(n, a, u) : tipo === "auth" ? auth(op, { ...a, token }) : tipo === "storage" ? almacen(op, a, u) : { error: { message: "?" } };
    res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ data: out.data ?? null, error: out.error ?? null }));
  }
  if (url.pathname === "/__estado") { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ DB, USERS: USERS.map(({ password, ...r }) => r), FILES: Object.keys(FILES), OPCIONES })); }
  if (url.pathname === "/__opciones" && req.method === "POST") { let b = ""; for await (const ch of req) b += ch; const o = JSON.parse(b);
    if (o.confirmar) { const us = USERS.find(x => x.email === o.confirmar); if (us) us.confirmado = true; delete o.confirmar; }
    Object.assign(OPCIONES, o); res.writeHead(200); return res.end("{}"); }
  if (url.pathname === "/__reiniciar") { sembrar(); res.writeHead(200); return res.end("{}"); }
  if (url.pathname === "/__archivo") { const n = url.searchParams.get("n"); res.writeHead(200, { "Content-Type": FILES[n]?.tipo || "application/octet-stream" }); return res.end(FILES[n]?.tipo === "application/pdf" ? "%PDF-1.4\n% PDF de prueba\n" : "audio de prueba"); }
  let f = path.join(RAIZ, decodeURIComponent(url.pathname)); if (url.pathname === "/") f = path.join(RAIZ, "index.html");
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("no"); }
  res.writeHead(200, { "Content-Type": TIPOS_MIME[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" }); fs.createReadStream(f).pipe(res);
}).listen(PUERTO, () => console.log(`Servidor de pruebas en http://localhost:${PUERTO}`));
