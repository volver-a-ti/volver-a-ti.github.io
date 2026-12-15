// Motor de la base de datos simulada (Supabase en memoria) para pruebas y para la vista previa.
// Las reglas de quién ve qué imitan las de esquema.sql + migraciones 001–010, 017 y 018.
// Funciona igual en Node (pruebas/servidor_simulado.mjs) y en el navegador (vista previa sin servidor).
(function (raiz) {
function crearMotor(EXTRA) {
const ahora = () => new Date().toISOString();
const uid = () => crypto.randomUUID();
const hoyUTC = () => new Date().toISOString().slice(0, 10);
// Columnas y valores por defecto de cada tabla (como en esquema.sql + migraciones)
const DEF = {
  perfiles: () => ({ nombre: "", email: null, telefono: null, estado: "pendiente", ultima_visita: null, creado: ahora(), bienvenida: null, nota_bienvenida: "" }),
  ajustes: () => ({}),
  temas: () => ({ descripcion: "", estado: "abriendo", orden: null, para_ti: "", abre: null, audio: "", audio_seg: null, escuchado: null, creado: ahora() }),
  sesiones: () => ({ recordado: null, gcal_uid: null, lugar: "", enlace: "", estado: "programada", comentario: "", tarea: "", nota_clienta: "", zona: "", creado: ahora() }),
  recursos: () => ({ texto: "", url: "", archivo: "", duracion: "", visto: false, respuesta: null, respuesta_fecha: null, favorito: false, creado: ahora() }),
  recordatorios: () => ({ fecha: null, hecho: false, creado: ahora() }),
  practicas: () => ({ descripcion: "", url: "", activa: true, desde: null, favorito: false, duracion: "", recurso_id: null, para_que: "", cuando: "", adapta_de: null, creado: ahora() }),
  registros: () => ({ dia: hoyUTC(), sentir: "", nota: "", creado: ahora() }),
  animo: () => ({ dia: hoyUTC(), nivel: null, palabra: "", creado: ahora() }),
  notas: () => ({ titulo: "", compartida: false, respuesta: null, respuesta_fecha: null, audio: "", creado: ahora() }),
  comidas: () => ({ dia: hoyUTC(), sentir: "", creado: ahora() }),
  emergencias: () => ({ mensaje: "", atendida: false, creado: ahora() }),
  notas_privadas: () => ({ creado: ahora() }),
  motivacion: () => ({ clienta_id: null, dia: hoyUTC(), tipo: "frase", creado: ahora() }),
  biblioteca: () => ({ descripcion: "", enlace: "", practicas: [], acuerdo: "", nota: "", audio: "", audio_seg: null, usos: 0, usado: null, creado: ahora() }),
  materiales: () => ({ tipo: "audio", texto: "", url: "", archivo: "", publico: false, categoria: "", orden: 0, duracion: "", creado: ahora() }),
  admins: () => ({}),
  calendario: () => ({ ical: "", ultima: null, resultado: {} }),
  push_subs: () => ({ tz_offset: 0, hora: 9, recordatorio: true, novedades: true, citas: true, creado: ahora() }),
  seguimientos: () => ({ tipo: "seguimiento", sesion_id: null, proxima_id: null, tema: "", trabajamos: "", acuerdo: "", retomar: "", editado: null, nota: "", practica_id: null, recurso_id: null, publicado: ahora(), creado: ahora() }),
  mensajes: () => ({ texto: "", audio: "", audio_seg: null, leido: false, origen: "", creado: ahora() }),
  respuestas_practica: () => ({ texto: "", atendida: false, creado: ahora() }),
  recomendaciones: () => ({ practica_id: null, seguimiento_id: null, nota: "", activa: true, creado: ahora() }),
  llaves: () => ({ creado: ahora() }),
  resumenes: () => ({ texto: "", publicado: null, visto: null, editado: null, creado: ahora() }),
  grupo_marcas: () => ({ lema: "", descripcion: "", color: "#C9A86A", estado: "activa", enlace: "", orden: 0, creado: ahora() }),
  grupo_cuentas: () => ({ usuario: "", enlace: "", objetivo: "", creado: ahora() }),
  grupo_contenido: () => ({ plataforma: "", formato: "", guion: "", estado: "idea", fecha: null, enlace: "", tambien_en: [], creado: ahora(), actualizado: ahora() }),
  grupo_tareas: () => ({ marca: null, nota: "", fecha: null, prioridad: "normal", hecha: null, creado: ahora() }),
  grupo_contactos: () => ({ contenido_id: null, origen: "", telefono: "", email: "", interes: "", mensaje: "", estado: "nuevo", nota: "", creado: ahora() }),
  grupo_metas: () => ({ marca: null, nota: "", fecha: null, lograda: null, creado: ahora() }),
  plantillas_practica: () => ({ tipo: "tarea", para_que: "", descripcion: "", duracion: "", cuando: "", url: "", usos: 0, usado: null, creado: ahora() }),
};
const UNICOS = { registros: [["practica_id", "dia"]], animo: [["clienta_id", "dia"]], push_subs: [["endpoint"]], seguimientos: [["sesion_id"]], resumenes: [["clienta_id", "mes"]] };
const PK = { admins: "user_id", llaves: "clienta_id" };

let DB, USERS, FILES, OPCIONES;
function sembrarBase() {
  DB = Object.fromEntries(Object.keys(DEF).map(t => [t, []]));
  USERS = []; FILES = {}; OPCIONES = { confirmarCorreo: false, correos: [] };
  const adam = { id: "aaaaaaaa-0000-4000-8000-000000000001", email: "adam@prueba.test", password: "clave-adam-123", nombre: "Adam" };
  USERS.push(adam); DB.perfiles.push({ ...DEF.perfiles(), id: adam.id, nombre: "Adam", email: adam.email, estado: "activa" }); DB.admins.push({ user_id: adam.id });
  DB.calendario.push({ id: 1, ical: "", ultima: null, resultado: {} });
  DB.ajustes.push({ id: 1, whatsapp: "https://wa.me/message/PRUEBA", bienvenida: "", texto_emergencia: "", bienvenida_material: null, plazo_respuesta: "", plazo_activacion: "", aviso_whatsapp: false });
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
function sembrarPlantillas() { // como la 018: las prácticas de las plantillas de tema pasan a plantillas de práctica
  for (const b of DB.biblioteca) for (const p of b.practicas || []) if (p.titulo && !DB.plantillas_practica.some(x => x.titulo === p.titulo))
    DB.plantillas_practica.push({ ...DEF.plantillas_practica(), id: uid(), tipo: p.tipo || "tarea", titulo: p.titulo, descripcion: p.descripcion || "", duracion: p.duracion || "" });
}
function sembrarGrupo() { // como la 020: las cinco marcas de AREVALO GROUP
  [["dr-adam", "Dr. Adam Arévalo", "La marca personal · Premium", "#C9A86A", "activa", ""], ["volver-a-ti", "Método Volver a Ti", "Acompañamientos 1:1", "#9E2238", "activa", "/"],
   ["media", "Arevalo Media", "Agencia de publicidad", "#C0703F", "lanzamiento", ""], ["mind", "Arevalo Mind", "Programas para personas y empresarios", "#8F8A6A", "lanzamiento", ""],
   ["experience", "Arevalo Experience", "Organización de eventos", "#B5707A", "lanzamiento", ""]]
    .forEach(([id, nombre, lema, color, estado, enlace], i) => DB.grupo_marcas.push({ ...DEF.grupo_marcas(), id, nombre, lema, color, estado, enlace, orden: i + 1 }));
}
function sembrar() { sembrarBase(); sembrarPlantillas(); sembrarGrupo(); if (EXTRA) EXTRA({ DB, USERS, FILES, DEF, uid, ahora }); }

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
  if (t.startsWith("grupo_")) return esAdmin(u);
  if (t === "notas_privadas" || t === "biblioteca" || t === "plantillas_practica" || t === "calendario") return esAdmin(u);
  if (t === "resumenes") return (r.clienta_id === u && !!r.publicado) || esAdmin(u);
  if (t === "materiales") return esAdmin(u) || r.publico || DB.recomendaciones.some(x => x.material_id === r.id && x.clienta_id === u);
  if (t === "llaves") return r.clienta_id === u;
  if (t === "motivacion") return r.clienta_id == null || r.clienta_id === u || esAdmin(u);
  return r.clienta_id === u || esAdmin(u);
}
function puedeEscribir(t, r, u, op) {
  if (!u) return false;
  if (t === "perfiles") return op !== "insert" && (r.id === u || esAdmin(u)) && (op !== "delete" || esAdmin(u));
  if (t === "notas") return r.clienta_id === u;
  if (t === "mensajes") return op === "insert" ? (r.clienta_id === u && r.de === "ella" && !r.leido && !r.origen && (!r.audio || r.audio.startsWith(u + "/voz/"))) || (esAdmin(u) && r.de === "adam") : esAdmin(u);
  if (t === "respuestas_practica") return op === "insert" ? (r.clienta_id === u && !r.atendida && DB.practicas.some(p => p.id === r.practica_id && p.clienta_id === u)) || esAdmin(u) : esAdmin(u);
  if (t.startsWith("grupo_") || t === "recomendaciones" || t === "resumenes" || t === "plantillas_practica" || t === "calendario") return esAdmin(u);
  if (t === "llaves") return false;
  if (SOLO_ADAM_ESCRIBE.includes(t) || ["notas_privadas", "biblioteca", "materiales", "motivacion", "ajustes"].includes(t)) return esAdmin(u);
  if (ELLA_ESCRIBE.includes(t)) return r.clienta_id === u || esAdmin(u);
  if (t === "push_subs") return r.clienta_id === u;
  return false;
}
const verArchivo = (n, u) => { if (!u) return false; const p = n.split("/");
  if (p[0] === u) return true;
  if (p[0] === "biblioteca") return esAdmin(u) || DB.materiales.some(m => m.archivo === n && (m.publico || DB.recomendaciones.some(r => r.material_id === m.id && r.clienta_id === u)));
  if (!esAdmin(u)) return false;
  return p[1] !== "voz" || DB.notas.some(x => x.audio === n && x.compartida) || DB.mensajes.some(x => x.audio === n); };
const subirArchivo = (n, u) => esAdmin(u) || (n.split("/")[0] === u && n.split("/")[1] === "voz");

// ---------- motor de consultas ----------
function pasa(r, f) {
  const v = r[f.c];
  switch (f.op) {
    case "eq": return String(v) === String(f.v);
    case "neq": return String(v) !== String(f.v);
    case "gte": return v != null && String(v) >= String(f.v);
    case "lt": return v != null && String(v) < String(f.v);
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
      if (t === "perfiles" && !esAdmin(u)) { delete cambio.estado; delete cambio.nota_bienvenida; } // proteger_estado / proteger_nota_bienvenida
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
    case "marca_publica": { const m = DB.grupo_marcas.find(x => x.id === a.m); return { data: m ? [{ id: m.id, nombre: m.nombre, lema: m.lema, descripcion: m.descripcion, color: m.color }] : [] }; }
    case "pedir_informacion": { // como la función de la 020
      if (!DB.grupo_marcas.some(x => x.id === a.m)) return { error: { message: "marca desconocida" } };
      const tel = String(a.t || "").replace(/[^0-9+]/g, ""), e = String(a.e || "").trim().toLowerCase();
      if (String(a.n || "").trim().length < 2) return { error: { message: "falta el nombre" } };
      if (tel.length < 7 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return { error: { message: "falta un teléfono o un correo" } };
      if (DB.grupo_contactos.some(x => x.marca === a.m && Date.now() - new Date(x.creado) < 6e5 && ((tel && x.telefono === tel) || (e && x.email === e)))) return {};
      DB.grupo_contactos.push({ ...DEF.grupo_contactos(), id: uid(), marca: a.m, contenido_id: DB.grupo_contenido.some(x => x.id === a.c) ? a.c : null, origen: a.o || "", nombre: String(a.n).trim(), telefono: tel, email: e, interes: a.i || "", mensaje: a.msg || "" });
      return {};
    }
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
    case "mi_llave": { if (!u) return { error: { message: "sin sesión" } }; let k = DB.llaves.find(x => x.clienta_id === u); if (!k) DB.llaves.push(k = { ...DEF.llaves(), clienta_id: u, llave: btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))) }); return { data: k.llave }; }
    case "resumen_visto": { const r = DB.resumenes.find(x => x.id === a.rid && x.clienta_id === u && x.publicado && !x.visto); if (r) r.visto = ahora(); return {}; }
    case "tema_escuchado": { const r = mia("temas", a.tid); if (r && !r.escuchado) r.escuchado = ahora(); return {}; }
    case "marcar_mensajes_leidos": { DB.mensajes.filter(x => x.clienta_id === u && x.de === "adam").forEach(x => x.leido = true); return {}; }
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


sembrar();
return {
  ejecutar, rpc, auth, almacen, sembrar, DEF,
  get DB() { return DB; }, get USERS() { return USERS; }, get FILES() { return FILES; }, get OPCIONES() { return OPCIONES; },
  exportar: () => JSON.stringify({ DB, USERS, FILES }),
  importar: s => { const o = JSON.parse(s); for (const t of Object.keys(DEF)) o.DB[t] ||= []; DB = o.DB; USERS = o.USERS; FILES = o.FILES; },
  borrarUsuaria: id => { USERS = USERS.filter(x => x.id !== id); },
  confirmar: email => { const us = USERS.find(x => x.email === email); if (us) us.confirmado = true; },
  setUsuarios: v => { USERS = v; }
};
}
raiz.crearMotor = crearMotor;
if (typeof module !== "undefined") module.exports = { crearMotor };
})(typeof globalThis !== "undefined" ? globalThis : this);
