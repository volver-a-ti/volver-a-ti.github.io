import Link from "next/link";
import { sesion, nivelActual, hoyLocal, contenidos, fechasActivas, delDia, rango, type Reto } from "@/lib/datos";
import { constancia, siguienteDia, momentoDelDia } from "@/lib/plan";
import { CheckinAnimo, HabitoHoy, type HabitoHoyT } from "@/components/Hoy";
import { FilaContenido } from "@/components/Tarjetas";
import { Icono, Marca } from "@/components/Icono";
import { cookies } from "next/headers";

export const metadata = { title: "Hoy" };

export default async function Hoy({ searchParams }: { searchParams: Promise<{ sugerido?: string }> }) {
  const { sb, user } = await sesion();
  const [hoy, nivelTxt, todos, activas, sp] = await Promise.all([hoyLocal(), nivelActual(), contenidos(), fechasActivas(7), searchParams]);
  const nivel = rango(nivelTxt);
  const [perfil, mensaje, checkin, habitos, registros, insc] = await Promise.all([
    sb.from("perfiles").select("nombre").eq("id", user.id).maybeSingle(),
    sb.from("mensajes_dia").select("texto,provisional,fecha").lte("fecha", hoy).order("fecha", { ascending: false }).limit(1).maybeSingle(),
    sb.from("checkins").select("animo,emociones").eq("fecha", hoy).order("creado", { ascending: false }).limit(1).maybeSingle(),
    sb.from("habitos").select("id,clave,nombre,meta,unidad,momento").eq("activo", true).order("orden"),
    sb.from("habito_registros").select("habito_id,valor").eq("fecha", hoy),
    sb.from("inscripciones").select("id,inicio,reto_id,edicion_id,retos(*)").eq("estado", "activa").order("creado", { ascending: false }).limit(1).maybeSingle(),
  ]);

  // Hora local de la usuaria para abrir el momento que toca
  const tz = (await cookies()).get("tz")?.value;
  let hora = new Date().getUTCHours();
  try { hora = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: tz || "UTC" }).format(new Date())); } catch { /* UTC */ }
  const ahora = momentoDelDia(hora);

  const valor = new Map((registros.data ?? []).map((r) => [r.habito_id, r.valor]));
  const hs = (habitos.data ?? []).map((h) => ({ ...h, valor: valor.get(h.id) ?? 0 })) as (HabitoHoyT & { momento: string | null })[];
  const pendientes = hs.filter((h) => h.valor < h.meta).length;

  // Reto activo y su siguiente día
  let reto: Reto | null = null, sig: number | null = null, hechos = 0;
  if (insc.data) {
    reto = insc.data.retos as unknown as Reto;
    const { data: prog } = await sb.from("progreso_dias").select("dia").eq("inscripcion_id", insc.data.id).not("completado", "is", null);
    const dias = (prog ?? []).map((p) => p.dia);
    hechos = dias.length;
    sig = siguienteDia(reto.duracion_dias, dias, insc.data.inicio, hoy);
  }

  // Recomendaciones del día (estables durante el día; primero lo que puede abrir)
  const accesibles = todos.filter((c) => rango(c.acceso) <= nivel);
  const base = accesibles.length ? accesibles : todos;
  const con = (fn: (c: (typeof todos)[number]) => boolean) => base.filter(fn);
  const meditacion = delDia(con((c) => c.seccion === "respira" && c.etiquetas.includes("manana")), hoy);
  const movimiento = delDia(con((c) => c.tipo === "rutina"), hoy, 1);
  const desayuno = delDia(con((c) => c.tipo === "receta" && c.etiquetas.includes("desayuno")), hoy);
  const comida = delDia(con((c) => c.tipo === "receta" && !c.etiquetas.includes("desayuno")), hoy, 2);
  const pausa = delDia(con((c) => c.tipo === "respiracion"), hoy, 3);
  const noche = delDia(con((c) => (c.seccion === "descansa" || c.seccion === "respira") && c.etiquetas.includes("noche")), hoy, 4);
  const sugerido = sp.sugerido ? (await sb.from("retos").select("slug,titulo,subtitulo").eq("slug", sp.sugerido).maybeSingle()).data : null;

  const semana = constancia(activas, hoy, 7);
  const nombre = perfil.data?.nombre?.split(" ")[0] || "";
  const saludo = ahora === "manana" ? "Buenos días" : ahora === "tarde" ? "Buenas tardes" : "Buenas noches";

  const Momento = ({ id, titulo, icono, children }: { id: "manana" | "tarde" | "noche"; titulo: string; icono: string; children: React.ReactNode }) => (
    <details className="tarjeta" open={ahora === id} name="momento">
      <summary style={{ cursor: "pointer", listStyle: "none" }} className="fila entre">
        <h3 className="fila" style={{ gap: 8 }}><span style={{ color: "var(--oro)" }}><Icono n={icono} /></span>{titulo}</h3>
        {ahora === id && <span className="etiqueta">Ahora</span>}
      </summary>
      <div className="momento" style={{ marginTop: 8 }}>{children}</div>
    </details>
  );
  const hab = (m: string) => hs.filter((h) => (h.momento ?? "tarde") === m).map((h) => <HabitoHoy key={h.id} h={h} />);

  return (
    <>
      <header className="cabecera"><Marca /><Link href="/mi-espacio" aria-label="Mi espacio" className="icono-redondo"><Icono n="persona" /></Link></header>
      <section className="pila aparece">
        <p className="antetitulo">Hoy</p>
        <h1>{saludo}{nombre ? `, ${nombre}` : ""}.</h1>
        <p className="tenue">{pendientes ? `Tienes ${pendientes} ${pendientes === 1 ? "gesto" : "gestos"} de cuidado para hoy. Sin prisa.` : hs.length ? "Hoy ya te cuidaste. Lo que venga ahora es un regalo." : "Aquí tienes tu plan de hoy."}</p>
      </section>

      {mensaje.data && (
        <section className="tarjeta vino aparece">
          <p className="antetitulo">Mensaje del Dr. Adam Arévalo</p>
          <p className="cita">«{mensaje.data.texto}»</p>
          {mensaje.data.provisional && <p className="mini" style={{ color: "rgba(255,255,255,.7)" }}>Texto provisional, pendiente de revisión del Dr. Adam.</p>}
        </section>
      )}

      <CheckinAnimo previo={checkin.data} />

      {sugerido && !reto && (
        <Link href={`/retos/${sugerido.slug}`} className="tarjeta enlace suave">
          <p className="antetitulo">Sugerido para empezar</p><h3>{sugerido.titulo}</h3><p className="tenue">Basado en lo que nos contaste. Puedes empezar cuando quieras.</p>
        </Link>
      )}

      {reto && (
        <Link href={sig ? `/retos/${reto.slug}/dia/${sig}` : `/retos/${reto.slug}`} className="tarjeta enlace">
          <div className="fila entre"><p className="antetitulo">Tu reto</p><span className="mini">{hechos} de {reto.duracion_dias}</span></div>
          <h3>{reto.titulo}</h3>
          <div className="barra-progreso"><span style={{ width: `${(hechos / reto.duracion_dias) * 100}%` }} /></div>
          <p className="tenue">{sig ? `Día ${sig} te espera.` : hechos >= reto.duracion_dias ? "Completaste todos los días. ¡Enhorabuena!" : "Has hecho todo lo disponible hoy. Mañana se abre el siguiente día."}</p>
        </Link>
      )}

      <Momento id="manana" titulo="Mi mañana" icono="sol">
        <p className="mini">Intención, hidratación, respiración, desayuno y movimiento.</p>
        {hab("manana")}
        {meditacion && <FilaContenido c={meditacion} nivel={nivel} contexto="Meditación del día" />}
        {desayuno && <FilaContenido c={desayuno} nivel={nivel} contexto="Desayuno" />}
        {movimiento && <FilaContenido c={movimiento} nivel={nivel} contexto="Ejercicio recomendado" />}
        <Link className="item" href="/bienestar/diario/nuevo?tipo=intencion"><span className="icono-redondo"><Icono n="sol" /></span><span className="crece">Escribir mi intención</span><Icono n="flecha" t={16} /></Link>
      </Momento>

      <Momento id="tarde" titulo="Mi tarde" icono="pausa">
        <p className="mini">Alimentación, pausa consciente, cómo estás y lo pendiente.</p>
        {hab("tarde")}
        {comida && <FilaContenido c={comida} nivel={nivel} contexto="Receta del día" />}
        {pausa && <FilaContenido c={pausa} nivel={nivel} contexto="Pausa consciente" />}
        <Link className="item" href="/bienestar/necesito"><span className="icono-redondo"><Icono n="corazon" /></span><span className="crece">Lo que necesito hoy</span><Icono n="flecha" t={16} /></Link>
      </Momento>

      <Momento id="noche" titulo="Mi noche" icono="luna">
        <p className="mini">Reflexión, desconexión digital, gratitud, meditación y preparación para dormir.</p>
        {hab("noche")}
        <Link className="item" href="/bienestar/diario/nuevo?tipo=gratitud"><span className="icono-redondo"><Icono n="estrella" /></span><span className="crece">Tres cosas que agradezco</span><Icono n="flecha" t={16} /></Link>
        <Link className="item" href="/bienestar/diario/nuevo?tipo=reflexion"><span className="icono-redondo"><Icono n="pluma" /></span><span className="crece">Reflexión del día</span><Icono n="flecha" t={16} /></Link>
        {noche && <FilaContenido c={noche} nivel={nivel} contexto="Para dormir" />}
        <Link className="item" href="/bienestar/sueno"><span className="icono-redondo"><Icono n="luna" /></span><span className="crece">Diario de sueño</span><Icono n="flecha" t={16} /></Link>
      </Momento>

      <section className="tarjeta">
        <div className="fila entre"><h3>Tu semana</h3><Link className="mini" href="/mi-espacio/progreso">Ver progreso</Link></div>
        <div className="puntos">
          {Array.from({ length: 7 }, (_, i) => {
            const d = new Date(Date.parse(hoy + "T00:00:00Z") - (6 - i) * 864e5);
            const iso = d.toISOString().slice(0, 10);
            return <span key={iso} className={`punto ${activas.includes(iso) ? "si" : ""}`} title={iso}>{"DLMXJVS"[d.getUTCDay()]}</span>;
          })}
        </div>
        <p className="tenue">Te cuidaste {semana.dias} de los últimos 7 días. {semana.dias < 3 ? "Cada día es una nueva oportunidad para volver, sin culpa." : "Eso es constancia."}</p>
      </section>
    </>
  );
}
