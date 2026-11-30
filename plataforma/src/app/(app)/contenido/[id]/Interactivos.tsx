"use client";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import { registrar } from "@/lib/eventos";
import { Icono } from "@/components/Icono";

export function MarcarVisto({ id, tipo, seccion }: { id: string; tipo: string; seccion: string }) {
  useEffect(() => {
    const sb = supabaseNavegador();
    (async () => {
      const { data: { user } } = await sb.auth.getUser();
      if (user) await sb.from("historial").upsert({ user_id: user.id, contenido_id: id, actualizado: new Date().toISOString() }, { onConflict: "user_id,contenido_id" });
    })();
    registrar("abrir_contenido", { tipo, seccion });
  }, [id, tipo, seccion]);
  return null;
}

export function Favorito({ id, inicial }: { id: string; inicial: boolean }) {
  const [on, setOn] = useState(inicial);
  async function cambiar() {
    const sb = supabaseNavegador(); const { data: { user } } = await sb.auth.getUser(); if (!user) return;
    setOn(!on);
    const { error } = on ? await sb.from("favoritos").delete().eq("user_id", user.id).eq("contenido_id", id) : await sb.from("favoritos").insert({ user_id: user.id, contenido_id: id });
    if (error) setOn(on);
  }
  return <button className="boton sutil s" aria-pressed={on} onClick={cambiar}><Icono n="corazon" t={16} />{on ? "En favoritos" : "Guardar"}</button>;
}

type Patron = { inhala: number; sostiene: number; exhala: number; pausa: number };
const mmss = (s: number) => `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}`;
type Final = { antetitulo: string; titulo: string; texto: string; href: string; boton: string; secundario?: { href: string; texto: string } };
export function Respiracion({ patron, ciclos: ciclosBase, minutos, final }: { patron: Patron; ciclos: number; minutos?: number | null; final?: Final }) {
  const [terminado, setTerminado] = useState(false);
  // La práctica dura lo que anuncia la ficha: si dice 4 min, se ajustan los ciclos para llegar a 4 min
  const seg = patron.inhala + patron.sostiene + patron.exhala + patron.pausa || 1;
  const ciclos = minutos ? Math.max(ciclosBase, Math.round((minutos * 60) / seg)) : ciclosBase;
  const total = ciclos * seg;
  const fases = useMemo(() => ([["Inhala", patron.inhala, 1.6], ["Sostén", patron.sostiene, 1.6], ["Exhala", patron.exhala, 1], ["Pausa", patron.pausa, 1]] as const).filter((f) => f[1] > 0), [patron]);
  const [activo, setActivo] = useState(false);
  const [paso, setPaso] = useState(0);
  const [ciclo, setCiclo] = useState(1);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!activo) return;
    t.current = setTimeout(() => {
      const sig = (paso + 1) % fases.length;
      if (sig === 0) { if (ciclo >= ciclos) { setActivo(false); setPaso(0); setCiclo(1); registrar("completar_contenido", { tipo: "respiracion" }); if (final) setTerminado(true); return; } setCiclo(ciclo + 1); }
      setPaso(sig);
    }, fases[paso][1] * 1000);
    return () => { if (t.current) clearTimeout(t.current); };
  }, [activo, paso, ciclo, ciclos, fases]);
  const [nombre, segFase, escala] = fases[paso];
  return (
    <section className="tarjeta" style={{ alignItems: "center", textAlign: "center" }}>
      <div className="respiracion" aria-live="polite">
        <div className="circulo" style={{ transform: `scale(${activo ? escala : 1})`, transitionDuration: `${segFase}s` }}>{activo ? nombre : "Lista"}</div>
      </div>
      <p className="mini">{activo ? `Ciclo ${ciclo} de ${ciclos} · quedan unos ${mmss(Math.max(0, total - (ciclo - 1) * seg))}` : `Duración: ${mmss(total)} · ${ciclos} ciclos de ${[patron.inhala, patron.sostiene, patron.exhala, patron.pausa].filter(Boolean).join("-")} segundos`}</p>
      <button className="boton" onClick={() => { setActivo(!activo); setPaso(0); setCiclo(1); }}>{activo ? "Detener" : "Empezar"}</button>
      {terminado && final && typeof document !== "undefined" && createPortal(
        <div className="celebracion" role="dialog" aria-modal="true" aria-labelledby="t-final">
          <div className="pila" style={{ alignItems: "center", gap: 14, maxWidth: 360 }}>
            <div className="anillo"><Icono n="loto" t={44} /></div>
            <p className="antetitulo" style={{ color: "var(--champan-suave)" }}>{final.antetitulo}</p>
            <h2 id="t-final">{final.titulo}</h2>
            <p style={{ color: "rgba(255,255,255,.85)" }}>{final.texto}</p>
            <span className="firma" style={{ color: "var(--champan-suave)" }}>Adam Arévalo</span>
            <a className="boton claro" href={final.href}>{final.boton}</a>
            {final.secundario && <a className="mini" style={{ color: "rgba(255,255,255,.8)" }} href={final.secundario.href}>{final.secundario.texto}</a>}
          </div>
        </div>, document.body
      )}
    </section>
  );
}

export function Rutina({ pasos, advertencias, nivel, equipamiento }: { pasos: { nombre: string; segundos: number; detalle?: string }[]; advertencias?: string; nivel?: string; equipamiento?: string[] }) {
  const [i, setI] = useState(-1);
  const [resta, setResta] = useState(0);
  const [pausa, setPausa] = useState(false);
  useEffect(() => {
    if (i < 0 || pausa) return;
    if (resta <= 0) {
      if (i + 1 >= pasos.length) { setI(-2); registrar("completar_contenido", { tipo: "rutina" }); return; }
      setI(i + 1); setResta(pasos[i + 1].segundos); return;
    }
    const t = setTimeout(() => setResta(resta - 1), 1000);
    return () => clearTimeout(t);
  }, [i, resta, pausa, pasos]);
  const total = Math.round(pasos.reduce((a, p) => a + p.segundos, 0) / 60);
  return (
    <section className="tarjeta pila">
      <p className="mini">{nivel ? `Nivel ${nivel} · ` : ""}{total} min{equipamiento?.length ? ` · Necesitas: ${equipamiento.join(", ")}` : " · Sin material"}</p>
      {advertencias && <p className="aviso">{advertencias}</p>}
      {i >= 0 ? (
        <div className="pila" style={{ textAlign: "center" }} aria-live="polite">
          <p className="antetitulo">Paso {i + 1} de {pasos.length}</p>
          <h2>{pasos[i].nombre}</h2>
          {pasos[i].detalle && <p className="tenue">{pasos[i].detalle}</p>}
          <p style={{ fontFamily: "var(--display)", fontSize: "3.2rem", lineHeight: 1 }}>{Math.floor(resta / 60)}:{String(resta % 60).padStart(2, "0")}</p>
          <div className="fila" style={{ justifyContent: "center" }}>
            <button className="boton sutil s" onClick={() => setPausa(!pausa)}>{pausa ? "Seguir" : "Pausar"}</button>
            <button className="boton sutil s" onClick={() => setResta(0)}>Siguiente</button>
            <button className="boton sutil s" onClick={() => { setI(-1); setPausa(false); }}>Terminar</button>
          </div>
        </div>
      ) : i === -2 ? (
        <div className="pila" style={{ textAlign: "center" }}><h3>¡Hecho!</h3><p className="tenue">Gracias por moverte por ti.</p><button className="boton linea s" onClick={() => setI(-1)}>Volver a empezar</button></div>
      ) : (
        <>
          {pasos.map((p, n) => <div key={n} className="item"><span className="crece">{p.nombre}{p.detalle ? <span className="mini"> · {p.detalle}</span> : null}</span><span className="mini">{p.segundos}s</span></div>)}
          <button className="boton" onClick={() => { setPausa(false); setI(0); setResta(pasos[0].segundos); }}>Empezar con temporizador</button>
        </>
      )}
    </section>
  );
}
