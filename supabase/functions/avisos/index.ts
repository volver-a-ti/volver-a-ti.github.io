// Volver a Ti · función «avisos»: envía notificaciones al móvil (Web Push).
// - {tipo:"clave"}            → devuelve la clave pública (cualquiera)
// - {tipo:"prueba"}           → aviso de prueba a la persona que la llama (sesión iniciada)
// - {tipo:"nuevo", ids, cuerpo} → solo el Dr. Adam: avisa a esas personas
// - {tipo:"diario"}           → solo el reloj de la base de datos (cabecera x-clave): recordatorio diario
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";

const db = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-clave", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const resp = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function config() {
  const { data } = await db.from("push_config").select("*").eq("id", 1).single();
  let cfg = data;
  if (!cfg.vapid_public) {
    const k = webpush.generateVAPIDKeys();
    await db.from("push_config").update({ vapid_public: k.publicKey, vapid_private: k.privateKey }).eq("id", 1);
    cfg = { ...cfg, vapid_public: k.publicKey, vapid_private: k.privateKey };
  }
  webpush.setVapidDetails("https://volver-a-ti.github.io", cfg.vapid_public, cfg.vapid_private);
  return cfg;
}

async function enviar(subs, cuerpo, titulo = "Volver a Ti", url = "/") {
  let n = 0;
  for (const s of subs || []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ titulo, cuerpo, url }), { TTL: 86400 });
      n++;
    } catch (e) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await db.from("push_subs").delete().eq("id", s.id);
    }
  }
  return n;
}

async function usuario(req) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await db.auth.getUser(token);
  return data?.user || null;
}

const fechaLocal = (d, offMin) => new Date(d.getTime() - offMin * 60000);
const iso = d => d.toISOString().slice(0, 10);

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  let body = {};
  try { body = await req.json(); } catch (_) {}
  const cfg = await config();

  if (body.tipo === "clave") return resp({ publica: cfg.vapid_public });

  if (body.tipo === "prueba") {
    const u = await usuario(req); if (!u) return resp({ error: "sin sesión" }, 401);
    const { data: subs } = await db.from("push_subs").select("*").eq("clienta_id", u.id);
    return resp({ enviados: await enviar(subs, "Así te llegarán los avisos de tu espacio 🤍") });
  }

  if (body.tipo === "nuevo") {
    const u = await usuario(req); if (!u) return resp({ error: "sin sesión" }, 401);
    const { data: adm } = await db.from("admins").select("user_id").eq("user_id", u.id).maybeSingle();
    if (!adm) return resp({ error: "no permitido" }, 403);
    const ids = (body.ids || []).slice(0, 500);
    const { data: subs } = await db.from("push_subs").select("*").in("clienta_id", ids);
    return resp({ enviados: await enviar(subs, String(body.cuerpo || "Tienes algo nuevo esperándote").slice(0, 200)) });
  }

  if (body.tipo === "diario") {
    if (req.headers.get("x-clave") !== cfg.clave) return resp({ error: "no permitido" }, 403);
    const ahora = new Date();
    const { data: subs } = await db.from("push_subs").select("*");
    const porPersona = {};
    for (const s of subs || []) {
      const loc = fechaLocal(ahora, s.tz_offset || 0);
      if (loc.getUTCHours() !== (s.hora ?? 9)) continue;
      (porPersona[s.clienta_id] ||= { dia: iso(loc), subs: [] }).subs.push(s);
    }
    let total = 0;
    for (const [id, { dia, subs: ss }] of Object.entries(porPersona)) {
      const { data: p } = await db.from("perfiles").select("estado").eq("id", id).maybeSingle();
      if (p?.estado !== "activa") continue;
      const { error: dup } = await db.from("push_log").insert({ clienta_id: id, dia, tipo: "diario" });
      if (dup) continue; // ya se avisó hoy
      const [{ data: hechas }, { data: prs }] = await Promise.all([
        db.from("registros").select("id").eq("clienta_id", id).eq("dia", dia).limit(1),
        db.from("practicas").select("desde").eq("clienta_id", id).eq("activa", true)
      ]);
      if (hechas?.length) continue;
      const abreHoy = (prs || []).some(x => x.desde === dia);
      const hayHoy = (prs || []).some(x => !x.desde || x.desde === dia);
      const cuerpo = abreHoy ? "Hoy se abre algo nuevo para ti 🤍" : hayHoy ? "Tu práctica de hoy te espera, sin prisa 🤍" : "¿Cómo estás hoy? Tu espacio te espera 🤍";
      total += await enviar(ss, cuerpo);
    }
    return resp({ enviados: total });
  }

  return resp({ error: "tipo desconocido" }, 400);
});
