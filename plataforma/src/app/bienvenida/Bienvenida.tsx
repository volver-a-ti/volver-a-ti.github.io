"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";
import { OBJETIVOS, AREAS, PREFERENCIAS } from "@/lib/catalogo";
import { generarPlan, type Plan } from "@/lib/plan";
import { registrar } from "@/lib/eventos";

type R = {
  nombre: string; edad: string; objetivos: string[]; estado_emocional: string | null; descanso: string | null; actividad: string | null;
  alimentacion: string | null; minutos_dia: number | null; areas: string[]; preferencias: string[]; hora_manana: string; hora_noche: string;
};

function Opciones({ valores, elegido, multiple, onCambio }: { valores: readonly (readonly [string, string])[]; elegido: string[] | string | null; multiple?: boolean; onCambio: (v: string[] | string) => void }) {
  const esta = (v: string) => (Array.isArray(elegido) ? elegido.includes(v) : elegido === v);
  return (
    <div className="opciones">
      {valores.map(([v, t]) => (
        <button key={v} type="button" className="opcion" aria-pressed={esta(v)}
          onClick={() => multiple && Array.isArray(elegido) ? onCambio(esta(v) ? elegido.filter((x) => x !== v) : [...elegido, v]) : onCambio(v)}>{t}</button>
      ))}
    </div>
  );
}

/** «Respiración 4-6 para bajar el ritmo» del contenido inicial (identificador fijo) */
const RESPIRACION = "ed6ab926-c673-ed48-dd3d-fcfde10c4ecf";

export function Bienvenida({ nombreInicial }: { nombreInicial: string }) {
  const sb = supabaseNavegador();
  const router = useRouter();
  const [paso, setPaso] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [r, setR] = useState<R>({ nombre: nombreInicial, edad: "", objetivos: [], estado_emocional: null, descanso: null, actividad: null, alimentacion: null,
    minutos_dia: null, areas: [], preferencias: [], hora_manana: "08:00", hora_noche: "22:00" });
  const pon = <K extends keyof R>(k: K, v: R[K]) => setR((x) => ({ ...x, [k]: v }));

  const Pregunta = ({ t, children }: { t: string; children: React.ReactNode }) => <div className="pila" style={{ gap: 8 }}><p style={{ fontWeight: 400 }}>{t}</p>{children}</div>;
  const PASOS: { titulo: string; sub?: string; sensible?: boolean; cuerpo: React.ReactNode; valido?: boolean }[] = [
    { titulo: "Hola. Este es tu espacio.", sub: "Seis preguntas cortas para preparar tu plan. Puedes omitir cualquiera y cambiar o borrar tus respuestas cuando quieras.",
      cuerpo: <div className="pila">
        <label>¿Cómo quieres que te llamemos?<input type="text" value={r.nombre} maxLength={60} onChange={(e) => pon("nombre", e.target.value)} autoFocus /></label>
        <label>Edad (opcional)<input type="number" inputMode="numeric" min={16} max={110} value={r.edad} onChange={(e) => pon("edad", e.target.value)} style={{ maxWidth: 140 }} /></label>
      </div>, valido: r.nombre.trim().length > 0 },
    { titulo: "¿Qué te gustaría lograr?", sub: "Elige todo lo que resuene contigo.",
      cuerpo: <Opciones valores={OBJETIVOS} elegido={r.objetivos} multiple onCambio={(v) => pon("objetivos", v as string[])} /> },
    { titulo: "¿Cómo estás últimamente?", sub: "Solo tú verás estas respuestas. No son un diagnóstico: nos ayudan a acompañarte mejor.", sensible: true,
      cuerpo: <div className="pila" style={{ gap: 18 }}>
        <Pregunta t="Cómo te sientes"><Opciones valores={[["bien", "En general bien"], ["cansada", "Con cansancio"], ["estresada", "Con estrés"], ["triste", "Con tristeza"], ["ansiosa", "Con inquietud o ansiedad"], ["desconectada", "Lejos de mí"]]} elegido={r.estado_emocional} onCambio={(v) => pon("estado_emocional", v as string)} /></Pregunta>
        <Pregunta t="Cómo descansas"><Opciones valores={[["bien", "Duermo bien"], ["regular", "A veces me cuesta"], ["mal", "Descanso mal casi siempre"]]} elegido={r.descanso} onCambio={(v) => pon("descanso", v as string)} /></Pregunta>
      </div> },
    { titulo: "Tu día a día", sub: "Sin juicio: aquí no contamos calorías ni pasos.",
      cuerpo: <div className="pila" style={{ gap: 18 }}>
        <Pregunta t="Cuánto te mueves"><Opciones valores={[["nada", "Casi nada"], ["poca", "Un poco"], ["regular", "Varias veces por semana"], ["mucha", "Casi todos los días"]]} elegido={r.actividad} onCambio={(v) => pon("actividad", v as string)} /></Pregunta>
        <Pregunta t="Cómo comes"><Opciones valores={[["ordenada", "Con bastante orden"], ["irregular", "Irregular, según el día"], ["desordenada", "Cuando puedo"]]} elegido={r.alimentacion} onCambio={(v) => pon("alimentacion", v as string)} /></Pregunta>
        <Pregunta t="Tiempo al día para ti"><Opciones valores={[["5", "5 minutos"], ["10", "10 minutos"], ["20", "20 minutos"], ["30", "30 minutos o más"]]} elegido={r.minutos_dia ? String(r.minutos_dia) : null} onCambio={(v) => pon("minutos_dia", Number(v))} /></Pregunta>
      </div> },
    { titulo: "¿Qué quieres cuidar?",
      cuerpo: <div className="pila" style={{ gap: 18 }}>
        <Pregunta t="Áreas"><Opciones valores={AREAS} elegido={r.areas} multiple onCambio={(v) => pon("areas", v as string[])} /></Pregunta>
        <Pregunta t="Cómo prefieres los contenidos"><Opciones valores={PREFERENCIAS} elegido={r.preferencias} multiple onCambio={(v) => pon("preferencias", v as string[])} /></Pregunta>
      </div> },
    { titulo: "¿A qué hora te acompañamos?", sub: "Guardamos tus horarios para los recordatorios.",
      cuerpo: <div className="fila"><label className="crece">Por la mañana<input type="time" value={r.hora_manana} onChange={(e) => pon("hora_manana", e.target.value)} /></label>
        <label className="crece">Por la noche<input type="time" value={r.hora_noche} onChange={(e) => pon("hora_noche", e.target.value)} /></label></div> },
  ];

  async function terminar(saltar = false) {
    setGuardando(true); setError("");
    try {
      const { data: { user } } = await sb.auth.getUser();
      if (!user) throw new Error("sin sesión");
      const p = generarPlan(r);
      const edad = r.edad ? Number(r.edad) : null;
      const e1 = r.nombre.trim() ? await sb.from("perfiles").update({ nombre: r.nombre.trim() }).eq("id", user.id) : { error: null };
      const e2 = await sb.from("perfil_bienestar").upsert({
        user_id: user.id, edad: edad && edad >= 16 && edad <= 110 ? edad : null, objetivos: r.objetivos, estado_emocional: r.estado_emocional, descanso: r.descanso,
        actividad: r.actividad, alimentacion: r.alimentacion, minutos_dia: r.minutos_dia, areas: r.areas, preferencias: r.preferencias,
        hora_manana: r.hora_manana || null, hora_noche: r.hora_noche || null, plan_inicial: { habitos: p.habitos.map((h) => h.clave), reto: p.reto, razones: p.razones },
        onboarding_completo: new Date().toISOString(), consentimiento_privacidad: new Date().toISOString(), actualizado: new Date().toISOString(),
      });
      const e3 = await sb.from("habitos").upsert(p.habitos.map((h, i) => ({ user_id: user.id, clave: h.clave, nombre: h.nombre, icono: h.icono, meta: h.meta, unidad: h.unidad, momento: h.momento, orden: i })),
        { onConflict: "user_id,clave", ignoreDuplicates: true });
      const err = e1.error || e2.error || e3.error;
      if (err) throw err;
      registrar("bienvenida_completa", { pasos_omitidos: [r.edad, r.estado_emocional, r.descanso].filter((x) => !x).length, saltada: saltar });
      if (saltar) { router.replace("/hoy"); router.refresh(); return; }
      setPlan(p);
    } catch { setError("No pudimos guardar tus respuestas. Revisa tu conexión e inténtalo de nuevo."); }
    finally { setGuardando(false); }
  }

  if (plan) return (
    <div className="pila aparece">
      <p className="antetitulo">Tu plan inicial</p>
      <h1>{r.nombre.trim() || "Hola"}, empezamos.</h1>
      <p className="tenue">Hemos preparado un plan de {plan.minutos} minutos al día. Es un punto de partida: lo puedes cambiar cuando quieras desde Mi espacio.</p>
      <div className="tarjeta">
        <h3>Tus hábitos para empezar</h3>
        {plan.habitos.map((h) => <div key={h.clave} className="item"><span className="crece">{h.nombre}</span><span className="mini">{h.momento === "manana" ? "Mañana" : h.momento === "tarde" ? "Tarde" : "Noche"}</span></div>)}
      </div>
      <div className="tarjeta suave"><h3>Por qué</h3>{plan.razones.map((x) => <p key={x} className="tenue">· {x}</p>)}</div>
      <p className="aviso">Este plan se basa en tus respuestas y en reglas generales de bienestar. No es una recomendación médica.</p>
      <div className="tarjeta destacada">
        <p className="antetitulo">Antes de empezar</p>
        <h2>Hagamos juntos tu primer momento</h2>
        <p className="tenue">Una respiración guiada de 3 minutos. Es la mejor manera de entender qué es Volver a Ti.</p>
        <button className="boton claro" style={{ alignSelf: "flex-start" }} onClick={() => { router.replace(`/contenido/${RESPIRACION}?primera=1`); router.refresh(); }}>Empezar ahora</button>
      </div>
      <button className="enlace-texto" style={{ alignSelf: "center" }} onClick={() => { router.replace(`/hoy?sugerido=${plan.reto}`); router.refresh(); }}>Prefiero ir a mi día</button>
    </div>
  );

  const P = PASOS[paso];
  const ultimo = paso === PASOS.length - 1;
  return (
    <div className="pila aparece" key={paso}>
      <div className="barra-progreso" aria-label={`Paso ${paso + 1} de ${PASOS.length}`}><span style={{ width: `${((paso + 1) / PASOS.length) * 100}%` }} /></div>
      <p className="mini">Paso {paso + 1} de {PASOS.length}{P.sensible ? " · Pregunta opcional y privada" : ""}</p>
      <h1>{P.titulo}</h1>
      {P.sub && <p className="tenue">{P.sub}</p>}
      <div style={{ margin: "8px 0" }}>{P.cuerpo}</div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="fila entre">
        {paso > 0 ? <button type="button" className="enlace-texto" onClick={() => setPaso(paso - 1)}>Atrás</button> : <span />}
        <div className="fila">
          {paso > 0 && !ultimo && <button type="button" className="boton sutil" onClick={() => setPaso(paso + 1)}>Omitir</button>}
          <button type="button" className="boton" disabled={P.valido === false || guardando} onClick={() => (ultimo ? terminar() : setPaso(paso + 1))}>
            {ultimo ? (guardando ? "Preparando…" : "Crear mi plan") : "Continuar"}
          </button>
        </div>
      </div>
      <button type="button" className="enlace-texto" style={{ alignSelf: "center", marginTop: 8 }} disabled={guardando} onClick={() => terminar(true)}>Ahora no, ir directamente a la app</button>
      <p className="mini" style={{ textAlign: "center" }}>Puedes responder más tarde desde Mi espacio › Mi información.</p>
    </div>
  );
}
