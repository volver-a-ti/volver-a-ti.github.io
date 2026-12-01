// Servidor local de pruebas: sirve la app y simula Supabase (base de datos, cuentas y archivos) en memoria.
// Las reglas de quién ve qué están en pruebas/motor_simulado.js (imitan esquema.sql). Solo para pruebas en local; no se publica nada.
// Uso: node pruebas/servidor_simulado.mjs [puerto]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import crypto from "node:crypto";

const require = createRequire(import.meta.url);
const { crearMotor } = require("./motor_simulado.js");
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PUERTO = +(process.argv[2] || 8787);
const M = crearMotor();

const TIPOS_MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".css": "text/css" };
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/__mock" && req.method === "POST") {
    let body = ""; for await (const ch of req) body += ch;
    const { tipo, token, q, op, a, n } = JSON.parse(body); const u = M.USERS.some(x => x.id === token) ? token : null;
    const out = tipo === "db" ? M.ejecutar(q, u) : tipo === "rpc" ? M.rpc(n, a, u) : tipo === "auth" ? M.auth(op, { ...a, token }) : tipo === "storage" ? M.almacen(op, a, u) : { error: { message: "?" } };
    res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ data: out.data ?? null, error: out.error ?? null }));
  }
  if (url.pathname === "/__estado") { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ DB: M.DB, USERS: M.USERS.map(({ password, ...r }) => r), FILES: Object.keys(M.FILES), OPCIONES: M.OPCIONES })); }
  if (url.pathname === "/__opciones" && req.method === "POST") { let b = ""; for await (const ch of req) b += ch; const o = JSON.parse(b);
    if (o.confirmar) { M.confirmar(o.confirmar); delete o.confirmar; }
    Object.assign(M.OPCIONES, o); res.writeHead(200); return res.end("{}"); }
  // Solo pruebas: crea datos ficticios «antiguos» directamente (sin reglas), p. ej. una cuenta con semanas de historial
  if (url.pathname === "/__insertar" && req.method === "POST") { let b = ""; for await (const ch of req) b += ch; const o = JSON.parse(b);
    if (o.usuario) M.USERS.push(o.usuario);
    for (const [t, filas] of Object.entries(o.filas || {})) for (const f of filas) M.DB[t].push({ ...M.DEF[t](), ...(t === "perfiles" || !("id" in f) && t !== "admins" ? { id: crypto.randomUUID() } : {}), ...f });
    res.writeHead(200); return res.end("{}"); }
  if (url.pathname === "/__reiniciar") { M.sembrar(); res.writeHead(200); return res.end("{}"); }
  if (url.pathname === "/__archivo") { const n = url.searchParams.get("n"); res.writeHead(200, { "Content-Type": M.FILES[n]?.tipo || "application/octet-stream" }); return res.end(M.FILES[n]?.tipo === "application/pdf" ? "%PDF-1.4\n% PDF de prueba\n" : "audio de prueba"); }
  let f = path.join(RAIZ, decodeURIComponent(url.pathname)); if (url.pathname === "/") f = path.join(RAIZ, "index.html");
  if (f.startsWith(RAIZ) && fs.existsSync(f) && fs.statSync(f).isDirectory()) { if (!url.pathname.endsWith("/")) { res.writeHead(301, { Location: url.pathname + "/" + url.search }); return res.end(); } f = path.join(f, "index.html"); } // como GitHub Pages
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("no"); }
  res.writeHead(200, { "Content-Type": TIPOS_MIME[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" }); fs.createReadStream(f).pipe(res);
}).listen(PUERTO, () => console.log(`Servidor de pruebas en http://localhost:${PUERTO}`));
