import { test } from "node:test";
import assert from "node:assert/strict";
import { generarPlan, diaActual, diaDisponible, siguienteDia, constancia, momentoDelDia } from "./plan.ts";
import { detectarSeñal } from "./crisis.ts";

test("plan: siempre agua e intención, y respeta el tiempo disponible", () => {
  const p = generarPlan({ objetivos: ["descansar", "calma", "emociones", "movimiento", "alimentacion"], minutos_dia: 5 });
  assert.deepEqual(p.habitos.slice(0, 2).map((h) => h.clave), ["agua", "intencion"]);
  assert.equal(p.habitos.length, 3, "con 5 minutos al día, máximo 3 hábitos");
  assert.equal(generarPlan({ objetivos: ["descansar", "calma", "emociones", "movimiento", "alimentacion"], minutos_dia: 30 }).habitos.length, 5);
});

test("plan: sugiere el reto de sueño si quiere descansar", () => {
  assert.equal(generarPlan({ objetivos: ["descansar"] }).reto, "dormir-mejor");
  assert.equal(generarPlan({ descanso: "mal" }).reto, "dormir-mejor");
  assert.equal(generarPlan({ objetivos: ["tiempo"] }).reto, "tiempo-personal");
  assert.equal(generarPlan({}).reto, "eligiendote");
});

test("plan: sin respuestas (todo omitido) también funciona", () => {
  const p = generarPlan({});
  assert.ok(p.habitos.length >= 2);
  assert.ok(p.razones.length >= 1);
});

test("retos: días disponibles y recuperables sin castigo", () => {
  assert.equal(diaActual("2026-11-01", "2026-11-01"), 1);
  assert.equal(diaActual("2026-11-01", "2026-11-03"), 3);
  assert.ok(diaDisponible(3, "2026-11-01", "2026-11-03"));
  assert.ok(!diaDisponible(4, "2026-11-01", "2026-11-03"));
  assert.equal(siguienteDia(28, [1, 3], "2026-11-01", "2026-11-05"), 2, "puede recuperar el día 2");
  assert.equal(siguienteDia(3, [1, 2, 3], "2026-11-01", "2026-11-05"), null);
  assert.ok(diaDisponible(1, "2026-12-10", "2026-12-01"), "edición futura: el día 1 se puede ver");
});

test("constancia: % de días con actividad, sin rachas que castiguen", () => {
  assert.deepEqual(constancia(["2026-11-29", "2026-11-27"], "2026-11-29"), { dias: 2, total: 7, porcentaje: 29 });
  assert.equal(constancia([], "2026-11-29").porcentaje, 0);
});

test("momento del día", () => {
  assert.equal(momentoDelDia(8), "manana");
  assert.equal(momentoDelDia(15), "tarde");
  assert.equal(momentoDelDia(21), "noche");
});

test("crisis: detecta señales claras (con y sin tildes)", () => {
  assert.equal(detectarSeñal("A veces pienso que no quiero vivir"), "suicidio");
  assert.equal(detectarSeñal("he pensado en el SUICIDIO"), "suicidio");
  assert.equal(detectarSeñal("quiero hacerme daño"), "autolesion");
  assert.equal(detectarSeñal("mi pareja me pega cuando bebe"), "violencia");
  assert.equal(detectarSeñal("Me maltrata con palabras"), "violencia");
});

test("crisis: no salta con textos cotidianos", () => {
  for (const t of ["Hoy fue un día pesado pero dormí bien", "me encanta vivir aquí", "La película de suspense me mató de risa", "Estoy cansada del trabajo"])
    assert.equal(detectarSeñal(t), null, t);
});
