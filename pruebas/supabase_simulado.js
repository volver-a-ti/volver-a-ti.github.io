// Sustituto de supabase-js para las pruebas locales: habla con pruebas/servidor_simulado.mjs.
// Solo implementa lo que usa la app.
(function () {
  const llamar = async body => { const r = await fetch("/__mock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, token: sesion()?.access_token || null }) }); return r.json(); };
  const sesion = () => { try { return JSON.parse(localStorage.getItem("mock_sesion") || "null"); } catch (_) { return null; } };
  const oyentes = [];
  const emitir = ev => oyentes.forEach(f => { try { f(ev, sesion()); } catch (e) { console.error(e); } });
  class Consulta {
    constructor(tabla) { this.q = { tabla, op: "select", filtros: [], orden: [], limite: null, cols: "*", single: null, devolver: false }; }
    select(cols = "*") { if (this.q.op === "select") this.q.cols = cols; else this.q.devolver = true; this.q.cols = cols; return this; }
    insert(d) { this.q.op = "insert"; this.q.datos = d; return this; }
    upsert(d, o = {}) { this.q.op = "upsert"; this.q.datos = d; this.q.onConflict = o.onConflict; return this; }
    update(d) { this.q.op = "update"; this.q.datos = d; return this; }
    delete() { this.q.op = "delete"; return this; }
    eq(c, v) { this.q.filtros.push({ c, op: "eq", v }); return this; }
    neq(c, v) { this.q.filtros.push({ c, op: "neq", v }); return this; }
    gte(c, v) { this.q.filtros.push({ c, op: "gte", v }); return this; }
    lt(c, v) { this.q.filtros.push({ c, op: "lt", v }); return this; }
    lte(c, v) { this.q.filtros.push({ c, op: "lte", v }); return this; }
    in(c, v) { this.q.filtros.push({ c, op: "in", v }); return this; }
    is(c, v) { this.q.filtros.push({ c, op: "is", v }); return this; }
    not(c, op, v) { this.q.filtros.push({ c, op: "not" + op, v }); return this; }
    or(s) { this.q.filtros.push({ op: "or", v: s.split(",").map(x => { const [c, op, ...r] = x.split("."); const v = r.join("."); return { c, op, v: op === "is" && v === "null" ? null : v }; }) }); return this; }
    order(c, o = {}) { this.q.orden.push({ c, asc: o.ascending !== false, nullsFirst: !!o.nullsFirst }); return this; }
    limit(n) { this.q.limite = n; return this; }
    maybeSingle() { this.q.single = "maybe"; return this; }
    single() { this.q.single = "single"; return this; }
    then(ok, ko) { return llamar({ tipo: "db", q: this.q }).then(ok, ko); }
  }
  window.supabase = { createClient: () => {
    // Enlace de recuperación simulado: #mock_recuperar=<id de usuaria>
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get("mock_recuperar")) { localStorage.setItem("mock_sesion", JSON.stringify({ access_token: h.get("mock_recuperar"), user: { id: h.get("mock_recuperar") } })); history.replaceState(null, "", location.pathname); setTimeout(() => emitir("PASSWORD_RECOVERY"), 300); }
    return {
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
        upload: (name, _blob, o = {}) => llamar({ tipo: "storage", op: "upload", a: { name, contentType: o.contentType } }),
        copy: (from, to) => llamar({ tipo: "storage", op: "copy", a: { from, to } }),
        list: dir => llamar({ tipo: "storage", op: "list", a: { dir } }),
        remove: names => llamar({ tipo: "storage", op: "remove", a: { names } }),
        createSignedUrl: name => llamar({ tipo: "storage", op: "sign", a: { name } })
      }) },
      functions: { invoke: async () => ({ data: null, error: { message: "sin función en pruebas" } }) }
    };
  } };
})();
