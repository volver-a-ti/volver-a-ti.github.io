"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador, hoyISO } from "@/lib/supabase/client";
import { EMOCIONES, TIPOS_DIARIO } from "@/lib/catalogo";
import { detectarSeñal, type Señal } from "@/lib/crisis";
import { registrar } from "@/lib/eventos";
import { ApoyoCrisis } from "./Crisis";


type Entrada = { id: string; tipo: string; titulo: string; texto: string; emocion: string | null; intensidad: number | null; fecha: string };

export function EditorDiario({ entrada, tipoInicial, preguntaInicial }: { entrada?: Entrada; tipoInicial?: string; preguntaInicial?: string }) {
  const sb = supabaseNavegador();
  const router = useRouter();
  const [tipo, setTipo] = useState(entrada?.tipo ?? (tipoInicial && TIPOS_DIARIO[tipoInicial] ? tipoInicial : "libre"));
  const [titulo, setTitulo] = useState(entrada?.titulo ?? preguntaInicial ?? "");
  const [texto, setTexto] = useState(entrada?.texto ?? "");
  const [emocion, setEmocion] = useState<string | null>(entrada?.emocion ?? null);
  const [intensidad, setIntensidad] = useState<number | null>(entrada?.intensidad ?? null);
  const [estado, setEstado] = useState<"" | "guardando" | "error">("");
  const [señal, setSeñal] = useState<Señal>(null);

  async function guardar() {
    setEstado("guardando");
    const s = detectarSeñal(`${titulo} ${texto}`);
    const { data: { user } } = await sb.auth.getUser(); if (!user) return;
    const fila = { tipo, titulo: titulo.trim(), texto, emocion, intensidad: emocion ? intensidad : null, actualizado: new Date().toISOString() };
    const { error } = entrada ? await sb.from("diario").update(fila).eq("id", entrada.id) : await sb.from("diario").insert({ ...fila, user_id: user.id, fecha: hoyISO() });
    if (error) { setEstado("error"); return; }
    setEstado("");
    if (!entrada) registrar("diario_guardado", { tipo });
    if (s) { setSeñal(s); return; }   // si hay señal, se queda en la página mostrando apoyo
    router.push("/bienestar/diario"); router.refresh();
  }
  async function borrar() {
    if (!entrada || !confirm("¿Borrar esta entrada para siempre?")) return;
    await sb.from("diario").delete().eq("id", entrada.id);
    router.push("/bienestar/diario"); router.refresh();
  }

  return (
    <div className="pila">
      <div className="opciones">{Object.entries(TIPOS_DIARIO).map(([k, t]) => <button key={k} className="opcion" style={{ padding: "6px 12px", fontSize: ".8rem" }} aria-pressed={tipo === k} onClick={() => setTipo(k)}>{t.nombre}</button>)}</div>
      <h1>{TIPOS_DIARIO[tipo].nombre}</h1>
      <p className="tenue">{TIPOS_DIARIO[tipo].guia}</p>
      <label>Título (opcional)<input type="text" value={titulo} maxLength={120} onChange={(e) => setTitulo(e.target.value)} /></label>
      <label>Tu texto<textarea value={texto} onChange={(e) => setTexto(e.target.value)} style={{ minHeight: 220 }} maxLength={20000} autoFocus={!entrada} /></label>
      <div className="pila">
        <p className="mini">¿Qué emoción está más presente? (opcional)</p>
        <div className="opciones">{EMOCIONES.map((e) => <button key={e} className="opcion" style={{ padding: "6px 12px", fontSize: ".8rem" }} aria-pressed={emocion === e} onClick={() => setEmocion(emocion === e ? null : e)}>{e}</button>)}</div>
        {emocion && <label>Intensidad: {intensidad ?? "–"} de 5<input type="range" min={1} max={5} value={intensidad ?? 3} onChange={(e) => setIntensidad(Number(e.target.value))} /></label>}
      </div>
      <ApoyoCrisis señal={señal} onCerrar={() => { setSeñal(null); router.push("/bienestar/diario"); router.refresh(); }} />
      {estado === "error" && <p className="error" role="alert">No se pudo guardar. Tu texto sigue aquí; inténtalo de nuevo.</p>}
      <div className="fila entre">
        {entrada ? <button className="enlace-texto" style={{ color: "var(--peligro)" }} onClick={borrar}>Borrar</button> : <span />}
        <button className="boton" disabled={estado === "guardando" || (!texto.trim() && !titulo.trim())} onClick={guardar}>{estado === "guardando" ? "Guardando…" : "Guardar"}</button>
      </div>
      <p className="mini">Privado: solo tú puedes leerlo.</p>
    </div>
  );
}
