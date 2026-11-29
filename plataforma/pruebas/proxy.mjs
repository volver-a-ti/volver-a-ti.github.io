// Pasarela local con la misma forma de URL que Supabase: /auth/v1 → GoTrue, /rest/v1 → PostgREST, /storage/v1 → (no disponible).
// Imprime las claves anon y service_role firmadas con el secreto del stack local de pruebas.
import http from "node:http";
import crypto from "node:crypto";

const SECRET = "super-secret-jwt-token-with-at-least-32-characters-long";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
export const firmar = (p) => { const h = b64({ alg: "HS256", typ: "JWT" }), c = b64(p); return `${h}.${c}.${crypto.createHmac("sha256", SECRET).update(`${h}.${c}`).digest("base64url")}`; };
export const ANON = firmar({ role: "anon", iss: "supabase", iat: 1700000000, exp: 2000000000 });
export const SERVICE = firmar({ role: "service_role", iss: "supabase", iat: 1700000000, exp: 2000000000 });

const destino = (url) => url.startsWith("/auth/v1") ? { port: 9999, path: url.slice(8) || "/" } : url.startsWith("/rest/v1") ? { port: 3001, path: url.slice(8) || "/" } : null;

export function arrancar(puerto = 54321) {
  const srv = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader("Access-Control-Expose-Headers", "*");
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    const d = destino(req.url);
    if (!d) { res.writeHead(404, { "Content-Type": "application/json" }); return res.end('{"error":"no disponible en el stack local"}'); }
    const headers = { ...req.headers, host: `localhost:${d.port}` };
    // Como en Supabase: si no hay Authorization, se usa la apikey (rol anon/service)
    if (!headers.authorization && headers.apikey) headers.authorization = `Bearer ${headers.apikey}`;
    const p = http.request({ host: "127.0.0.1", port: d.port, path: d.path, method: req.method, headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    p.on("error", (e) => { res.writeHead(502); res.end(String(e)); });
    req.pipe(p);
  });
  return new Promise((ok) => srv.listen(puerto, () => ok(srv)));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await arrancar();
  console.log(`Pasarela en http://localhost:54321\nANON=${ANON}\nSERVICE=${SERVICE}`);
}
