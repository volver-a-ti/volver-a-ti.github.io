"use client";
import { useEffect, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";
import { Icono } from "./Icono";

const soporta = () => typeof window !== "undefined" && "PushManager" in window && "Notification" in window && "serviceWorker" in navigator;
const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const instalada = () => matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
const u8 = (b: string) => { const p = "=".repeat((4 - (b.length % 4)) % 4); const r = atob((b + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };

/** Recordatorios suaves al móvil, a la hora de mañana y noche que eligió en la bienvenida. */
export function Recordatorios({ horas }: { horas: string }) {
  const sb = supabaseNavegador();
  const [estado, setEstado] = useState<"cargando" | "no" | "si" | "imposible" | "ios">("cargando");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    (async () => {
      if (!soporta()) return setEstado(esIOS() && !instalada() ? "ios" : "imposible");
      const reg = await Promise.race([navigator.serviceWorker.ready, new Promise<null>((r) => setTimeout(() => r(null), 2500))]);
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      setEstado(sub ? "si" : "no");
    })();
  }, []);
  async function activar() {
    setMsg("");
    if (await Notification.requestPermission() !== "granted") return setMsg("Sin tu permiso no podemos avisarte. Puedes darlo en los ajustes del móvil.");
    const { data, error } = await sb.functions.invoke("avisos", { body: { tipo: "clave" } });
    if (error || !data?.publica) return setMsg("Los recordatorios aún no están listos. Inténtalo más tarde.");
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(data.publica) });
      const j = sub.toJSON(); const { data: { user } } = await sb.auth.getUser(); if (!user) return;
      const { error: e2 } = await sb.from("push_subs").upsert({ clienta_id: user.id, endpoint: j.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth, tz_offset: new Date().getTimezoneOffset() }, { onConflict: "endpoint" });
      if (e2) throw e2;
      sb.functions.invoke("avisos", { body: { tipo: "prueba" } });
      setEstado("si");
    } catch { setMsg("No se pudieron activar en este dispositivo."); }
  }
  async function desactivar() {
    const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
    if (sub) { await sb.from("push_subs").delete().eq("endpoint", sub.endpoint); await sub.unsubscribe().catch(() => {}); }
    setEstado("no");
  }
  if (estado === "cargando") return null;
  return (
    <section className="tarjeta pila">
      <div className="fila" style={{ gap: 12 }}><span className="icono-redondo"><Icono n="campana" /></span><div className="crece"><h3>Recordatorios</h3><p className="mini">Un aviso suave {horas}.</p></div></div>
      {estado === "si" && <><p className="tenue"><Icono n="check" t={16} /> Activados en este dispositivo.</p><button className="enlace-texto mini" style={{ alignSelf: "flex-start" }} onClick={desactivar}>Desactivar</button></>}
      {estado === "no" && <button className="boton" onClick={activar}>Activar recordatorios</button>}
      {estado === "ios" && <p className="tenue">En iPhone, primero añade la app a tu pantalla de inicio (botón Compartir › «Añadir a pantalla de inicio») y ábrela desde ahí.</p>}
      {estado === "imposible" && <p className="tenue">Este navegador no permite recordatorios. Prueba desde la app instalada en tu móvil.</p>}
      {msg && <p className="error" role="alert">{msg}</p>}
    </section>
  );
}
