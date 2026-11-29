"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseNavegador, hoyISO } from "@/lib/supabase/client";
import { esUrlExterna, type Bloque } from "@/lib/bloques";
import { detectarSeñal, type Señal } from "@/lib/crisis";
import { habitoPorClave } from "@/lib/catalogo";
import { registrar } from "@/lib/eventos";
import { ApoyoCrisis } from "@/components/Crisis";
import { Icono } from "@/components/Icono";

type Resp = Record<string, string | string[]>;
type Props = {
  bloques: Bloque[]; urls: Record<number, string>; fichas: Record<string, { id: string; titulo: string; tipo: string; duracion_min: number | null }>;
  inscripcionId: string | null; dia: number; total: number; slug: string; certificado: boolean;
  retoId: string; puede: boolean;   // puede = tiene acceso al reto (si no, el día es una muestra que se vive entera)
  previo: { respuestas: Resp; completado: boolean } | null;
};

export function DiaReto({ bloques, urls, fichas, inscripcionId: inscInicial, dia, total, slug, previo, certificado, retoId, puede }: Props) {
  const sb = supabaseNavegador();
  const router = useRouter();
  const [resp, setResp] = useState<Resp>(previo?.respuestas ?? {});
  const [hecho, setHecho] = useState(!!previo?.completado);
  const [estado, setEstado] = useState<"" | "guardando" | "guardado" | "error">("");
  const [señal, setSeñal] = useState<Señal>(null);
  const [celebrar, setCelebrar] = useState(false);
  const [inscripcionId, setInscId] = useState(inscInicial);
  const muestra = !inscripcionId && !puede;           // sin acceso: se vive entera, se guarda solo en este dispositivo
  const claveMuestra = `vat-muestra-${slug}-${dia}`;
  const pon = (k: string, v: string | string[]) => { setResp((r) => ({ ...r, [k]: v })); setEstado(""); };

  useEffect(() => {
    if (!muestra) return;
    try { const g = JSON.parse(localStorage.getItem(claveMuestra) ?? "null"); if (g) { setResp(g.resp ?? {}); setHecho(!!g.hecho); } } catch { /* sin almacenamiento */ }
  }, [muestra, claveMuestra]);

  async function guardar(completar: boolean) {
    setEstado("guardando");
    const textos = Object.values(resp).flat().join(" ");
    const s = detectarSeñal(textos); if (s) setSeñal(s);
    if (muestra) {
      try { localStorage.setItem(claveMuestra, JSON.stringify({ resp, hecho: hecho || completar })); } catch { /* sin almacenamiento */ }
      setEstado("guardado");
      if (completar && !hecho) { setHecho(true); registrar("completar_dia_reto", { reto: slug, dia, muestra: true }); if (!s) setCelebrar(true); }
      return;
    }
    const { data: { user } } = await sb.auth.getUser(); if (!user) return;
    let insc = inscripcionId;
    if (!insc) {
      // Tiene acceso pero aún no empezó: completar el día 1 la inscribe en el reto
      const { data, error } = await sb.from("inscripciones").insert({ user_id: user.id, reto_id: retoId, inicio: hoyISO() }).select("id").single();
      if (error || !data) { setEstado("error"); return; }
      insc = data.id as string; setInscId(insc); registrar("iniciar_reto", { reto: slug, grupal: false });
    }
    const fila: Record<string, unknown> = { inscripcion_id: insc, user_id: user.id, dia, respuestas: resp, actualizado: new Date().toISOString() };
    if (completar) fila.completado = new Date().toISOString();
    const { error } = await sb.from("progreso_dias").upsert(fila, { onConflict: "inscripcion_id,dia" });
    if (error) { setEstado("error"); return; }
    setEstado("guardado");
    if (completar && !hecho) {
      setHecho(true);
      registrar("completar_dia_reto", { reto: slug, dia });
      // ¿Último día pendiente? Comprobamos cuántos hay completados
      const { count } = await sb.from("progreso_dias").select("dia", { count: "exact", head: true }).eq("inscripcion_id", insc).not("completado", "is", null);
      if ((count ?? 0) >= total) {
        await sb.from("inscripciones").update({ estado: "completada", completado: new Date().toISOString() }).eq("id", insc);
        registrar("completar_reto", { reto: slug });
        if (!s) { router.push(certificado ? `/retos/${slug}/certificado` : `/retos/${slug}`); router.refresh(); return; }
      }
      if (!s) setCelebrar(true);
      router.refresh();
    }
  }

  async function activarHabito(clave: string) {
    const h = habitoPorClave(clave); if (!h) return;
    const { data: { user } } = await sb.auth.getUser(); if (!user) return;
    await sb.from("habitos").upsert({ user_id: user.id, clave, nombre: h.nombre, icono: h.icono, meta: h.meta, unidad: h.unidad, momento: h.momento, activo: true }, { onConflict: "user_id,clave" });
    pon("habito_" + clave, "activado");
  }

  return (
    <div className="pila">
      {bloques.map((b, i) => {
        switch (b.tipo) {
          case "texto": return <section key={i} className="tarjeta">{b.titulo && <p className="antetitulo">{b.titulo}</p>}{b.texto.split("\n").map((p, j) => <p key={j}>{p}</p>)}</section>;
          case "video": return esUrlExterna(b.url) ? <section key={i} className="tarjeta">{b.titulo && <h3>{b.titulo}</h3>}<video src={b.url} controls playsInline preload="metadata" style={{ width: "100%", borderRadius: 12 }} /></section> : null;
          case "audio": return <section key={i} className="tarjeta">{b.titulo && <h3>{b.titulo}</h3>}{urls[i] ? <audio src={urls[i]} controls preload="none" style={{ width: "100%" }} /> : <p className="mini">Audio pendiente.</p>}</section>;
          case "descargable": return urls[i] ? <a key={i} href={urls[i]} className="tarjeta enlace fila" target="_blank" rel="noopener"><Icono n="descarga" /><span className="crece">{b.titulo || "Descargar material"}</span></a> : null;
          case "contenido": {
            const c = fichas[b.contenido_id];
            return c ? <Link key={i} href={`/contenido/${c.id}`} className="tarjeta enlace fila"><span className="icono-redondo"><Icono n="play" /></span><span className="crece"><span className="antetitulo" style={{ display: "block" }}>Práctica</span>{b.titulo || c.titulo}{c.duracion_min ? <span className="mini"> · {c.duracion_min} min</span> : null}</span><Icono n="flecha" t={16} /></Link> : null;
          }
          case "reflexion": return (
            <section key={i} className="tarjeta"><p className="antetitulo">Reflexión</p><label htmlFor={b.id} style={{ fontSize: "1.05rem", color: "var(--texto)", fontWeight: 500 }}>{b.pregunta}</label>
              <textarea id={b.id} value={(resp[b.id] as string) ?? ""} onChange={(e) => pon(b.id, e.target.value)} placeholder="Escribe con calma. Solo tú lo verás." maxLength={10000} />
            </section>);
          case "pregunta": return (
            <section key={i} className="tarjeta"><p style={{ fontWeight: 500 }}>{b.pregunta}</p>
              <div className="opciones">{b.opciones.map((o) => <button key={o} className="opcion" aria-pressed={resp[b.id] === o} onClick={() => pon(b.id, o)}>{o}</button>)}</div>
            </section>);
          case "checklist": {
            const marcados = (resp[b.id] as string[]) ?? [];
            return (
              <section key={i} className="tarjeta"><p className="antetitulo">{b.titulo || "Tu checklist de hoy"}</p>
                {b.items.map((it) => {
                  const on = marcados.includes(it);
                  return <div key={it} className="item"><button className="check" aria-pressed={on} aria-label={it} onClick={() => pon(b.id, on ? marcados.filter((x) => x !== it) : [...marcados, it])}>{on && <Icono n="check" t={15} />}</button><span className="crece">{it}</span></div>;
                })}
              </section>);
          }
          case "habito": {
            const h = habitoPorClave(b.clave);
            return h ? <section key={i} className="tarjeta suave fila"><span className="crece">{b.texto || `Añadir «${h.nombre}» a tus hábitos`}</span>
              <button className="boton s" disabled={resp["habito_" + b.clave] === "activado"} onClick={() => activarHabito(b.clave)}>{resp["habito_" + b.clave] === "activado" ? "Añadido ✓" : "Añadir"}</button></section> : null;
          }
        }
      })}

      <ApoyoCrisis señal={señal} onCerrar={() => setSeñal(null)} />

      {celebrar && (
        <div className="celebracion" role="dialog" aria-modal="true" aria-labelledby="t-celebra">
          <div className="pila" style={{ alignItems: "center", gap: 14, maxWidth: 360 }}>
            <div className="anillo"><Icono n="loto" t={44} /></div>
            <p className="antetitulo" style={{ color: "var(--champan-suave)" }}>Día {dia} de {total}</p>
            <h2 id="t-celebra">Hoy te elegiste.</h2>
            <p style={{ color: "rgba(255,255,255,.85)" }}>{muestra ? `Acabas de vivir el primer día. El resto del camino, ${total - 1} días más, te espera en Volver a Ti Plus.` : "Cada día que vuelves cuenta. No importa el ritmo: importa que sigues aquí."}</p>
            <span className="firma" style={{ color: "var(--champan-suave)" }}>Adam Arévalo</span>
            <div className="fila" style={{ justifyContent: "center" }}>
              {dia < total && (muestra
                ? <Link className="boton claro" href={`/mi-espacio/membresia?reto=${slug}`}>Continuar con el día {dia + 1}</Link>
                : <Link className="boton claro" href={`/retos/${slug}/dia/${dia + 1}`}>Ver el día {dia + 1}</Link>)}
              <button className="boton linea" style={{ color: "#fff", borderColor: "rgba(255,255,255,.6)" }} onClick={() => setCelebrar(false)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}

      <div className="pila barra-accion">
        <button className="boton ancho" disabled={estado === "guardando"} onClick={() => guardar(true)}>{hecho ? (estado === "guardado" ? "Guardado ✓" : "Guardar cambios") : "Completar el día"}</button>
        {!hecho && <button className="enlace-texto mini" style={{ alignSelf: "center" }} onClick={() => guardar(false)}>Guardar sin completar</button>}
        {estado === "error" && <p className="error" role="alert">No se pudo guardar. Revisa tu conexión.</p>}
      </div>
      {hecho && dia < total && <Link className="boton linea ancho" href={muestra ? `/mi-espacio/membresia?reto=${slug}` : `/retos/${slug}/dia/${dia + 1}`}>{muestra ? `Continuar con el día ${dia + 1}` : `Ir al día ${dia + 1}`}</Link>}
    </div>
  );
}
