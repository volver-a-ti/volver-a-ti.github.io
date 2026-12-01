// Construye una VISTA PREVIA de la app que funciona sin servidor: la app real (index.html) con una base de datos
// simulada dentro del navegador (pruebas/motor_simulado.js, mismas reglas de privacidad) y cuentas ficticias.
// Nada se conecta a Supabase ni a datos reales. Uso: node pruebas/vista_previa.mjs <salida.html>
import fs from "node:fs";
import path from "node:path";

const DIR = path.dirname(new URL(import.meta.url).pathname), RAIZ = path.join(DIR, "..");
const salida = process.argv[2] || path.join(DIR, "vista-previa.html");
let html = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8");
const motor = fs.readFileSync(path.join(DIR, "motor_simulado.js"), "utf8");
const config = fs.readFileSync(path.join(RAIZ, "config.js"), "utf8").replace(/url: "[^"]*"/, 'url: "https://vista-previa.invalid"').replace(/key: "[^"]*"/, 'key: "vista-previa"');

// ---------- datos ficticios ----------
const semilla = `function semillaVistaPrevia({ DB, USERS, FILES, DEF, uid }) {
  const d = n => new Date(Date.now() + n * 864e5), iso = n => d(n).toISOString(), dia = n => iso(n).slice(0, 10);
  const hora = (n, h, m = 0) => { const x = d(n); x.setUTCHours(h, m, 0, 0); return x.toISOString(); };
  const persona = (id, email, nombre, estado, creado, extra = {}) => { USERS.push({ id, email, password: "prueba-123", confirmado: true });
    DB.perfiles.push({ ...DEF.perfiles(), id, email, nombre, estado, creado, bienvenida: estado === "activa" ? { motivo: "Quiero volver a escucharme." } : null, ...extra }); };
  DB.ajustes[0].plazo_respuesta = "Respondo de lunes a viernes, normalmente en menos de 24 horas.";
  const ANA = "a0000000-0000-4000-8000-00000000a0a0", MARTA = "a0000000-0000-4000-8000-00000000b0b0", BEA = "a0000000-0000-4000-8000-00000000c0c0";
  persona(ANA, "ana@ejemplo.test", "Ana (ficticia)", "activa", iso(-38), { ultima_visita: iso(-1), nota_bienvenida: "Ana, me alegra que hayas dado este paso. Aquí vamos a ir a tu ritmo." });
  persona(MARTA, "marta@ejemplo.test", "Marta (ficticia)", "activa", iso(0));
  persona(BEA, "bea@ejemplo.test", "Bea (ficticia)", "pendiente", iso(0), { bienvenida: null });
  const lect = DB.materiales.find(m => m.titulo === "La culpa que no es tuya");
  DB.materiales.push({ ...DEF.materiales(), id: "m0000000-0000-4000-8000-0000000000a1", tipo: "audio", titulo: "Tres respiraciones antes de responder", categoria: "Calma", publico: false, archivo: "biblioteca/tres-respiraciones.m4a", duracion: "6 min", orden: 5 });
  FILES["biblioteca/tres-respiraciones.m4a"] = { tipo: "audio/mp4" };
  // Historial de Ana: dos temas, prácticas, citas, ánimo, mensajes y diario (todo inventado)
  const S1 = uid(), S2 = uid(), S3 = uid(), P1 = uid(), P2 = uid();
  DB.sesiones.push({ ...DEF.sesiones(), id: S1, clienta_id: ANA, fecha: hora(-23, 17), lugar: "Zoom", enlace: "https://zoom.us/j/000000", estado: "realizada", zona: "Europe/Madrid" },
                   { ...DEF.sesiones(), id: S2, clienta_id: ANA, fecha: hora(-2, 17), lugar: "Zoom", enlace: "https://zoom.us/j/000000", estado: "realizada", zona: "Europe/Madrid" },
                   { ...DEF.sesiones(), id: S3, clienta_id: ANA, fecha: hora(1, 17), lugar: "Zoom", enlace: "https://zoom.us/j/000000", estado: "programada", zona: "Europe/Madrid" });
  DB.practicas.push({ ...DEF.practicas(), id: P1, clienta_id: ANA, tipo: "tarea", titulo: "Carta que no vas a enviar", duracion: "15 min", para_que: "Para poner en palabras lo que callas con tu madre.", descripcion: "Escribe sin corregir. Al terminar, léela en voz baja y guárdala.", cuando: "Un momento tranquilo del fin de semana", activa: false, creado: iso(-23) },
                    { ...DEF.practicas(), id: P2, clienta_id: ANA, tipo: "tarea", titulo: "Un «no» pequeño", duracion: "5 min", para_que: "Para que notes qué sientes cuando te eliges, sin tener que justificarte.", descripcion: "1. Elige una situación sencilla en la que sueles decir que sí sin pensar.\\n2. Responde con calma: «Ahora no puedo».\\n3. Observa qué sientes después, sin juzgarlo.", cuando: "Cuando alguien te pida algo que no te apetece", activa: true, creado: iso(-2) });
  DB.seguimientos.push({ ...DEF.seguimientos(), id: uid(), clienta_id: ANA, sesion_id: S1, tema: "Mi madre y yo", trabajamos: "Lo que heredaste de tu madre y lo que quieres hacer distinto.", acuerdo: "Escribir una carta que no vas a enviar.", nota: "Te lo propongo porque hay cosas que necesitan salir antes de poder hablarlas.", practica_id: P1, publicado: iso(-23) },
                       { ...DEF.seguimientos(), id: uid(), clienta_id: ANA, sesion_id: S2, proxima_id: S3, tema: "La conversación que estoy evitando", trabajamos: "Lo que sientes antes de hablar con tu hermana y lo que te frena.", acuerdo: "Esta semana vas a decir un «no» pequeño, sin justificarte.", retomar: "Cómo te sentiste después de decir que no.", nota: "Te lo propongo porque en la sesión vimos cuánto te cuesta elegirte. Empieza por algo pequeño.", practica_id: P2, publicado: iso(-2) });
  DB.recomendaciones.push({ ...DEF.recomendaciones(), id: uid(), clienta_id: ANA, material_id: "m0000000-0000-4000-8000-0000000000a1", practica_id: P2, nota: "Escúchalo antes de tu práctica." });
  [[-20, 2, "agotada"], [-17, 3, ""], [-12, 3, "confusa"], [-9, 4, "ligera"], [-6, 4, ""], [-3, 2, "culpa"], [-1, 4, "valiente"]].forEach(([n, nivel, palabra]) => DB.animo.push({ ...DEF.animo(), id: uid(), clienta_id: ANA, dia: dia(n), nivel, palabra }));
  DB.registros.push({ ...DEF.registros(), id: uid(), clienta_id: ANA, practica_id: P1, dia: dia(-19), sentir: "Aliviada" }, { ...DEF.registros(), id: uid(), clienta_id: ANA, practica_id: P2, dia: dia(-1), sentir: "Tranquila" });
  DB.temas.push({ ...DEF.temas(), id: uid(), clienta_id: ANA, titulo: "Volver a escucharme", descripcion: "Reconocer lo que necesito antes de responder a los demás.", estado: "abierto", orden: 1, creado: iso(-30) },
                { ...DEF.temas(), id: uid(), clienta_id: ANA, titulo: "Poner límites con cariño", descripcion: "Decir que no sin sentir que fallo a nadie.", estado: "abriendo", orden: 2, creado: iso(-2), audio: ANA + "/temas/bienvenida-limites.m4a", audio_seg: 95 });
  FILES[ANA + "/temas/bienvenida-limites.m4a"] = { tipo: "audio/mp4" };
  // Resumen del mes anterior, ya publicado y aún sin leer (texto de ejemplo)
  const mesAnt = (() => { const x = new Date(); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() - 1); return x.toISOString().slice(0, 7) + "-01"; })();
  DB.resumenes.push({ ...DEF.resumenes(), id: uid(), clienta_id: ANA, mes: mesAnt, publicado: iso(-1), texto: "Ana, quiero dejarte unas palabras sobre este mes.\\n\\nEste mes trabajamos «Mi madre y yo» y empezaste a mirar «La conversación que estoy evitando». Te vi escribir lo que llevabas tiempo callando, y eso pide valentía.\\n\\nPara describir tus días elegiste palabras como «agotada», «ligera» y «valiente». Me quedo con la última: el mes que empieza, quiero que la lleves contigo.\\n\\n(Texto de ejemplo para la vista previa.)" });
  // Plantillas: una con audio de bienvenida y algunas ya usadas
  const lim = DB.biblioteca.find(b => b.titulo === "Límites"); if (lim) { lim.audio = "plantillas/limites.m4a"; lim.audio_seg = 120; lim.usos = 3; FILES["plantillas/limites.m4a"] = { tipo: "audio/mp4" }; }
  DB.plantillas_practica.push({ ...DEF.plantillas_practica(), id: uid(), tipo: "respiracion", titulo: "Respiración 4-7-8", duracion: "5 min", para_que: "Para que tu cuerpo encuentre calma antes de responder, {nombre}.", descripcion: "Inhala en 4 tiempos, sostén en 7 y suelta el aire en 8. Repite cuatro veces.", cuando: "Antes de una conversación difícil", usos: 4 });
  DB.mensajes.push({ ...DEF.mensajes(), id: uid(), clienta_id: ANA, de: "ella", texto: "Dr. Adam, escribí la carta. Me costó, pero me sentí más ligera.", leido: true, creado: iso(-18) },
                   { ...DEF.mensajes(), id: uid(), clienta_id: ANA, de: "adam", texto: "Gracias por contármelo, Ana. Que te sientas más ligera dice mucho. Lo hablamos en la sesión.", leido: true, creado: iso(-17) });
  DB.notas.push({ ...DEF.notas(), id: uid(), clienta_id: ANA, titulo: "Lo que no le dije", texto: "Esta nota es «Solo para mí»: el Dr. Adam no puede leerla (ejemplo ficticio).", compartida: false, creado: iso(-10) },
                { ...DEF.notas(), id: uid(), clienta_id: ANA, titulo: "Después de la sesión", texto: "Me di cuenta de que digo que sí para que no se enfaden conmigo.", compartida: true, respuesta: "Darte cuenta ya es un paso grande. Lo seguimos el martes.", respuesta_fecha: iso(-1), creado: iso(-2) });
  DB.motivacion.push({ ...DEF.motivacion(), id: uid(), texto: "Elegirte no es egoísmo: es empezar a tratarte como tratas a quien quieres.", dia: dia(-1) });
}`;

// ---------- sustituto de Supabase dentro del navegador ----------
const cliente = `(function () {
  const CLAVE = "vp_datos_v1";
  const M = crearMotor(semillaVistaPrevia);
  try { const g = localStorage.getItem(CLAVE); if (g) M.importar(g); } catch (_) {}
  const guardar = () => { try { localStorage.setItem(CLAVE, M.exportar()); } catch (_) {} };
  window.__vp = { M, guardar, reiniciar() { try { Object.keys(localStorage).forEach(k => localStorage.removeItem(k)); } catch (_) {} location.reload(); } };
  const sesion = () => { try { return JSON.parse(localStorage.getItem("mock_sesion") || "null"); } catch (_) { return null; } };
  const PDF = "data:application/pdf;base64," + btoa("%PDF-1.4\\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 120]>>endobj\\ntrailer<</Root 1 0 R>>\\n%%EOF");
  const llamar = async body => { await new Promise(r => setTimeout(r, 12));
    const token = sesion()?.access_token || null; const u = M.USERS.some(x => x.id === token) ? token : null;
    const { tipo, q, op, a, n } = body;
    const out = tipo === "db" ? M.ejecutar(q, u) : tipo === "rpc" ? M.rpc(n, a, u) : tipo === "auth" ? M.auth(op, { ...a, token }) : tipo === "storage" ? M.almacen(op, a, u) : { error: { message: "?" } };
    if (!(tipo === "db" && q.op === "select")) guardar();
    let data = out.data ?? null;
    if (tipo === "storage" && op === "sign" && data?.signedUrl) data = { signedUrl: /\\.pdf$/i.test(a.name) ? PDF : "data:audio/mp4;base64," };
    return JSON.parse(JSON.stringify({ data, error: out.error ?? null })); };
  const oyentes = []; const emitir = ev => oyentes.forEach(f => { try { f(ev, sesion()); } catch (e) { console.error(e); } });
  ${fs.readFileSync(path.join(DIR, "supabase_simulado.js"), "utf8").match(/class Consulta[\s\S]*?\n  }\n/)[0]}
  window.supabase = { createClient: () => ({
    from: t => new Consulta(t),
    rpc: (n, a = {}) => llamar({ tipo: "rpc", n, a }),
    auth: {
      getSession: async () => { const s = sesion(); if (!s) return { data: { session: null } }; const r = await llamar({ tipo: "auth", op: "user", a: {} }); if (!r.data) { localStorage.removeItem("mock_sesion"); return { data: { session: null } }; } return { data: { session: { ...s, user: r.data } } }; },
      signUp: async a => { const r = await llamar({ tipo: "auth", op: "signUp", a }); if (r.data?.session) { localStorage.setItem("mock_sesion", JSON.stringify(r.data.session)); emitir("SIGNED_IN"); } return r; },
      signInWithPassword: async a => { const r = await llamar({ tipo: "auth", op: "signIn", a }); if (r.data?.session) { localStorage.setItem("mock_sesion", JSON.stringify(r.data.session)); emitir("SIGNED_IN"); } return r; },
      signOut: async () => { localStorage.removeItem("mock_sesion"); emitir("SIGNED_OUT"); return { error: null }; },
      resetPasswordForEmail: (email, o = {}) => llamar({ tipo: "auth", op: "reset", a: { email, redirectTo: o.redirectTo } }),
      updateUser: a => llamar({ tipo: "auth", op: "updateUser", a }),
      onAuthStateChange: f => { oyentes.push(f); return { data: { subscription: { unsubscribe() {} } } }; }
    },
    storage: { from: () => ({
      upload: (name, _b, o = {}) => llamar({ tipo: "storage", op: "upload", a: { name, contentType: o.contentType } }),
      copy: (from, to) => llamar({ tipo: "storage", op: "copy", a: { from, to } }),
      list: dir => llamar({ tipo: "storage", op: "list", a: { dir } }),
      remove: names => llamar({ tipo: "storage", op: "remove", a: { names } }),
      createSignedUrl: name => llamar({ tipo: "storage", op: "sign", a: { name } })
    }) },
    functions: { invoke: async () => ({ data: null, error: { message: "En la vista previa no se envían avisos al teléfono." } }) }
  }) };
  // En el visor las ventanas de confirmación no aparecen: en la vista previa se aceptan solas
  window.confirm = () => true; window.prompt = (_, v) => v ?? "";
})();`;

// ---------- barra de la vista previa ----------
const barra = `<div id="vpBarra" role="region" aria-label="Vista previa">
  <div class="vpIn"><span class="vpTag">Vista previa</span><span class="vpTxt">Datos ficticios. Nada se envía a nadie ni toca tu base de datos real.</span>
  <label class="vpSel">Ver como <select id="vpCuenta" aria-label="Cuenta de prueba">
    <option value="">— elige una cuenta —</option>
    <option value="a0000000-0000-4000-8000-00000000a0a0">Ana · en proceso, con historial</option>
    <option value="a0000000-0000-4000-8000-00000000b0b0">Marta · primer día</option>
    <option value="a0000000-0000-4000-8000-00000000c0c0">Bea · pendiente de activación</option>
    <option value="aaaaaaaa-0000-4000-8000-000000000001">Dr. Adam · panel</option>
    <option value="nueva">Nueva cuenta · «Crear mi espacio»</option>
  </select></label><button type="button" id="vpReset">Reiniciar ejemplo</button></div></div>
<style>
#vpBarra{background:#2A1A12;color:#F3E7DA;font:500 12.5px/1.35 Montserrat,system-ui,sans-serif;border-bottom:1px solid rgba(214,180,120,.35)}
#vpBarra .vpIn{max-width:1100px;margin:0 auto;display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;padding-block:7px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
#vpBarra .vpTag{background:#C9A86A;color:#1A0F0A;border-radius:99px;padding:2px 9px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;font-size:11px}
#vpBarra .vpTxt{flex:1 1 220px;min-width:0}
#vpBarra .vpSel{display:flex;gap:6px;align-items:center;color:#F3E7DA;font-weight:600;margin:0}
#vpBarra select{font:inherit;padding:5px 6px;border-radius:8px;border:1px solid rgba(214,180,120,.5);background:#1A0F0A;color:#F3E7DA;max-width:62vw;width:auto;min-height:0}
#vpBarra button{font:inherit;background:none;border:1px solid rgba(214,180,120,.5);color:#F3E7DA;border-radius:8px;padding:5px 9px;cursor:pointer}
#vpBarra :focus-visible{outline:2px solid #C9A86A;outline-offset:2px}
</style>
<script>
(function () {
  const sel = document.getElementById("vpCuenta");
  let actual = null; try { actual = JSON.parse(localStorage.getItem("mock_sesion") || "null")?.access_token; } catch (_) {}
  if (actual && [...sel.options].some(o => o.value === actual)) sel.value = actual;
  sel.onchange = () => { const v = sel.value; if (!v) return;
    try { if (v === "nueva") { localStorage.removeItem("mock_sesion"); sessionStorage.setItem("vp_crear", "1"); }
          else { const u = window.__vp.M.USERS.find(x => x.id === v); localStorage.setItem("mock_sesion", JSON.stringify({ access_token: v, user: { id: v, email: u?.email } })); } } catch (_) {}
    location.reload(); };
  document.getElementById("vpReset").onclick = () => window.__vp.reiniciar();
  // Primera visita: se abre directamente como Ana, para ver la app sin tener que escribir nada
  let primera = false; try { primera = !localStorage.getItem("vp_visto"); localStorage.setItem("vp_visto", "1"); } catch (_) {}
  if (primera && !actual) { sel.value = "a0000000-0000-4000-8000-00000000a0a0"; sel.onchange(); }
})();
</script>`;

// ---------- montar ----------
const quitar = (a, b = "") => { if (!html.includes(a)) throw new Error("no encuentro: " + a.slice(0, 80)); html = html.replace(a, b); };
html = html.replace(/<!doctype html>\s*/i, "").replace(/<html[^>]*>\s*/i, "").replace(/<\/?head>\s*/gi, "").replace(/<\/html>\s*$/i, "").replace(/<body>/i, "").replace(/<\/body>/i, "");
html = html.replace(/<meta charset[^>]*>\s*/i, "").replace(/<meta name="viewport"[^>]*>\s*/i, "").replace(/<link rel="manifest"[^>]*>\s*/, "").replace(/<link rel="apple-touch-icon"[^>]*>\s*/, "");
html = html.replace(/<title>[^<]*<\/title>/, '<title>Vista previa del Método</title>');
quitar('<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js"></script>', `<script>${motor}\n${semilla}\n${cliente}</script>`);
quitar('<script src="config.js"></script>', `<script>${config}</script>`);
// «Crear mi espacio» en la vista previa (el visor no conserva ?nueva en la dirección)
quitar('function pantallaAcceso(modo = /^\\?(nueva|crear)/.test(location.search) ? "registro" : "entrar") {',
  'function pantallaAcceso(modo = (/^\\?(nueva|crear)/.test(location.search) || (() => { try { const v = sessionStorage.getItem("vp_crear"); sessionStorage.removeItem("vp_crear"); return v; } catch (_) { return false; } })()) ? "registro" : "entrar") {');
quitar('<div id="root"', barra + '\n<div id="root"');
fs.writeFileSync(salida, html);
console.log("Vista previa:", salida, Math.round(html.length / 1024) + " KB");
