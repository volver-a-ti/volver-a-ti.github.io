const SB = Deno.env.get("SUPABASE_URL");
const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

// Volver a Ti · función «avisos»: envía notificaciones al móvil (Web Push).
// Sin librerías externas: solo fetch y WebCrypto, para que arranque rápido.
// - GET o {tipo:"clave"}        → comprobar que funciona y devolver la clave pública
// - {tipo:"prueba"}             → aviso de prueba a quien la llama (sesión iniciada)
// - {tipo:"nuevo", ids, cuerpo} → solo el Dr. Adam: avisa a esas personas
// - {tipo:"diario"}             → solo el reloj de la base de datos (cabecera x-clave, cada 5 min): recordatorio diario, aviso el día antes de cada cita
//                                  y, al Dr. Adam, 3 h 30 min antes de cada sesión: «envíale el recordatorio por WhatsApp»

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

    if (body.tipo === "diario") {
      const cfg = await config();
      if (req.headers.get("x-clave") !== cfg.clave) return resp({ error: "no permitido" }, 403);
      const ahora = Date.now(); const porPersona = {};
      const todas = (await rest("push_subs?select=*")) || [];
      const admins = new Set(((await rest("admins?select=user_id")) || []).map(a => a.user_id));
      let total = 0;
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
          total += await enviar(subsAdam, `${nombre}: su sesión es hoy a las ${h}. Toca aquí para enviarle el recordatorio por WhatsApp.`, `/?recordar=${c.id}`, "recordar-" + c.id);
        }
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
