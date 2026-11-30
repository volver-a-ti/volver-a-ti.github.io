import Link from "next/link";
import { cookies } from "next/headers";
import { sesion, nivelActual, hoyLocal, contenidos, fechasActivas, delDia, rango, type Reto, type Contenido } from "@/lib/datos";
import { constancia, siguienteDia, momentoDelDia } from "@/lib/plan";
import { esUrlExterna } from "@/lib/bloques";
import { CheckinAnimo, HabitoHoy, type HabitoHoyT } from "@/components/Hoy";
import { VozDrAdam } from "@/components/VozDrAdam";
import { Ilustracion, Fondo, TONO_SECCION, FOTO_CONTENIDO, FOTO_SECCION, FOTO_MOMENTO, type Tono } from "@/components/Ilustracion";
import { Icono, Loto } from "@/components/Icono";
import { OBJETIVOS } from "@/lib/catalogo";

export const metadata = { title: "Hoy" };
const TIPO: Record<string, string> = { meditacion: "Meditación", audio: "Audio", sonido: "Sonido", respiracion: "Respiración", receta: "Receta", rutina: "Movimiento", articulo: "Lectura", reflexion: "Reflexión", video: "Vídeo", podcast: "Podcast" };

function Cubierta({ href, titulo, sub, clave, tono, portada }: { href: string; titulo: string; sub: string; clave: string; tono?: Tono; portada?: string | null }) {
  return (
    <Link href={href} className="cubierta chica">
      {portada ? <img className="fondo" src={portada} alt="" /> : <Ilustracion clave={clave} tono={tono} />}
      <span className="mini">{sub}</span>
      <span className="t">{titulo}</span>
    </Link>
  );
}

export default async function Hoy({ searchParams }: { searchParams: Promise<{ sugerido?: string }> }) {
  const { sb, user } = await sesion();
  const [hoy, nivelTxt, todos, activas, sp] = await Promise.all([hoyLocal(), nivelActual(), contenidos(), fechasActivas(7), searchParams]);
  const nivel = rango(nivelTxt);
  const [perfil, mensaje, checkin, habitos, registros, insc, bien] = await Promise.all([
    sb.from("perfiles").select("nombre").eq("id", user.id).maybeSingle(),
    sb.from("mensajes_dia").select("texto,audio,provisional,fecha").lte("fecha", hoy).order("fecha", { ascending: false }).limit(1).maybeSingle(),
    sb.from("checkins").select("animo,emociones").eq("fecha", hoy).order("creado", { ascending: false }).limit(1).maybeSingle(),
    sb.from("habitos").select("id,clave,nombre,meta,unidad,momento").eq("activo", true).order("orden"),
    sb.from("habito_registros").select("habito_id,valor").eq("fecha", hoy),
    sb.from("inscripciones").select("id,inicio,reto_id,retos(*)").eq("estado", "activa").order("creado", { ascending: false }).limit(1).maybeSingle(),
    sb.from("perfil_bienestar").select("objetivos").eq("user_id", user.id).maybeSingle(),
  ]);
  // «Por qué»: el primer objetivo que eligió en la bienvenida, en sus palabras
  const objetivo = OBJETIVOS.find(([k]) => (bien.data?.objetivos ?? []).includes(k))?.[1];
  const porque = objetivo ? `Porque quieres ${objetivo.charAt(0).toLowerCase()}${objetivo.slice(1)}` : null;

  // Momento del día en la hora local de la usuaria
  const tz = (await cookies()).get("tz")?.value;
  let hora = new Date().getUTCHours();
  try { hora = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: tz || "UTC" }).format(new Date())); } catch { /* UTC */ }
  const ahora = momentoDelDia(hora);
  const etiquetaMomento = ahora === "manana" ? "manana" : ahora === "noche" ? "noche" : "tarde";

  const valor = new Map((registros.data ?? []).map((r) => [r.habito_id, r.valor]));
  const hs = (habitos.data ?? []).map((h) => ({ ...h, valor: valor.get(h.id) ?? 0 })) as (HabitoHoyT & { momento: string | null })[];
  const pendientes = hs.filter((h) => h.valor < h.meta);

  // Reto activo
  let reto: Reto | null = null, sig: number | null = null, hechos = 0;
  if (insc.data) {
    reto = insc.data.retos as unknown as Reto;
    const { data: prog } = await sb.from("progreso_dias").select("dia").eq("inscripcion_id", insc.data.id).not("completado", "is", null);
    const dias = (prog ?? []).map((p) => p.dia);
    hechos = dias.length;
    sig = siguienteDia(reto.duracion_dias, dias, insc.data.inicio, hoy);
  }
  const { data: diaSig } = reto && sig ? await sb.from("reto_dias").select("titulo").eq("reto_id", reto.id).eq("dia", sig).maybeSingle() : { data: null };
  const sugerido = !reto && sp.sugerido ? (await sb.from("retos").select("slug,titulo,subtitulo").eq("slug", sp.sugerido).maybeSingle()).data : null;

  // Recomendaciones para este momento (primero lo que puede abrir)
  const accesibles = todos.filter((c) => rango(c.acceso) <= nivel);
  const base = accesibles.length ? accesibles : todos;
  const delMomento = base.filter((c) => c.etiquetas.includes(etiquetaMomento));
  const meditacion = delDia(base.filter((c) => c.seccion === "respira" && c.etiquetas.includes(ahora === "noche" ? "noche" : "manana")), hoy);
  const receta = delDia(base.filter((c) => c.tipo === "receta" && (ahora === "manana" ? c.etiquetas.includes("desayuno") : !c.etiquetas.includes("desayuno"))), hoy, 2);
  const movimiento = delDia(base.filter((c) => c.tipo === "rutina" && (ahora !== "noche" || c.etiquetas.includes("noche"))), hoy, 1);
  const carrusel = [meditacion, ...delMomento, receta, movimiento].filter((c, i, a): c is Contenido => !!c && a.findIndex((x) => x?.id === c.id) === i).slice(0, 5);

  // Tu siguiente paso: una sola acción principal
  const paso = reto && sig
    ? { href: `/retos/${reto.slug}/dia/${sig}`, ante: `Tu reto · día ${sig} de ${reto.duracion_dias}`, titulo: diaSig?.titulo || reto.titulo, sub: reto.titulo, progreso: hechos / reto.duracion_dias }
    : sugerido ? { href: `/retos/${sugerido.slug}`, ante: "Sugerido para empezar", titulo: sugerido.titulo, sub: porque ?? "Basado en lo que nos contaste", progreso: null }
    : meditacion ? { href: `/contenido/${meditacion.id}`, ante: `Para este momento · ${meditacion.duracion_min ?? 5} min`, titulo: meditacion.titulo, sub: porque ?? TIPO[meditacion.tipo] ?? "", progreso: null }
    : null;

  // Próximo encuentro en vivo (Premium): se muestra desde 3 semanas antes hasta que termina
  const { data: enc } = await sb.from("encuentros").select("id,titulo,fecha,duracion_min")
    .gt("fecha", new Date(Date.now() - 4 * 3600e3).toISOString()).lt("fecha", new Date(Date.now() + 21 * 864e5).toISOString())
    .order("fecha").limit(1).maybeSingle();
  const encuentro = enc && Date.parse(enc.fecha) + enc.duracion_min * 60e3 > Date.now() ? enc : null;
  const enlaceEnc = encuentro && nivel >= 2 ? ((await sb.from("encuentro_enlaces").select("enlace").eq("encuentro_id", encuentro.id).maybeSingle()).data?.enlace ?? null) : null;
  let fechaEnc = "";
  if (encuentro) { try { fechaEnc = new Date(encuentro.fecha).toLocaleString("es", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: tz || "UTC" }); } catch { fechaEnc = new Date(encuentro.fecha).toUTCString(); } }

  let audio: string | null = null;
  if (mensaje.data?.audio) audio = esUrlExterna(mensaje.data.audio) ? mensaje.data.audio : (await sb.storage.from("contenido").createSignedUrl(mensaje.data.audio, 3600)).data?.signedUrl ?? null;

  const semana = constancia(activas, hoy, 7);
  const nombre = perfil.data?.nombre?.split(" ")[0] || "";
  const saludo = ahora === "manana" ? "Buenos días" : ahora === "tarde" ? "Buenas tardes" : "Buenas noches";
  const fecha = new Date(hoy + "T12:00:00Z").toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const tonoPortada: Tono = ahora === "manana" ? "amanecer" : ahora === "tarde" ? "salvia" : "noche";


  return (
    <>
      <header className="portada-hoy">
        <Fondo foto={FOTO_MOMENTO[ahora]} clave={`hoy-${hoy}`} tono={tonoPortada} luna={ahora === "noche"} posicion="50% 55%" />
        <div className="cabecera" style={{ position: "absolute", top: "calc(env(safe-area-inset-top) + 12px)", left: 18, right: 18 }}>
          <span className="marca" style={{ color: "#fff" }}><Loto t={24} />VOLVER A TI</span>
          <Link href="/mi-espacio" aria-label="Mi espacio" style={{ color: "#fff" }}><Icono n="persona" /></Link>
        </div>
        <span className="mini">{fecha}</span>
        <h1>{saludo}{nombre ? <>,<br /><em>{nombre}.</em></> : "."}</h1>
      </header>

      <div className="solapa pila" style={{ gap: 18 }}>
        {mensaje.data && <VozDrAdam texto={mensaje.data.texto} audio={audio} foto="/dr-adam.jpg" provisional={mensaje.data.provisional} />}

        <CheckinAnimo previo={checkin.data} contenidos={todos.filter((c) => c.etiquetas.some((e) => e.startsWith("necesito:")))} nivel={nivel} />

        {paso && (
          <Link href={paso.href} className="tarjeta destacada enlace aparece">
            <p className="antetitulo">{paso.ante}</p>
            <h2>{paso.titulo}</h2>
            <div className="fila entre"><span className="tenue">{paso.sub}</span><span className="boton claro s">Empezar <Icono n="flecha" t={14} /></span></div>
            {paso.progreso !== null && <div className="barra-progreso"><span style={{ width: `${paso.progreso * 100}%` }} /></div>}
          </Link>
        )}

        {encuentro && (
          <section className="tarjeta sugerencia pila aparece" style={{ gap: 8 }}>
            <p className="antetitulo">En vivo con el Dr. Adam{nivel < 2 ? " · Premium" : ""}</p>
            <h3>{encuentro.titulo}</h3>
            <p className="tenue">{fechaEnc.charAt(0).toUpperCase() + fechaEnc.slice(1)}</p>
            {nivel >= 2
              ? (enlaceEnc ? <a className="boton s" style={{ alignSelf: "flex-start" }} href={enlaceEnc} target="_blank" rel="noopener">Entrar al encuentro</a> : <p className="mini">El enlace para entrar aparecerá aquí antes de empezar.</p>)
              : <Link className="boton linea s" style={{ alignSelf: "flex-start" }} href="/mi-espacio/membresia">Unirme con Premium</Link>}
          </section>
        )}

        {hs.length > 0 && (
          <section className="tarjeta">
            <div className="fila entre"><h3>Tus gestos de hoy</h3><span className="fila" style={{ gap: 12 }}><span className="mini">{hs.length - pendientes.length} de {hs.length}</span><Link className="mini" href="/mi-espacio/habitos">Editar mis hábitos</Link></span></div>
            {hs.map((h) => <HabitoHoy key={h.id} h={h} />)}
            {pendientes.length === 0 && <p className="tenue">Hoy ya te cuidaste. Lo que venga ahora es un regalo.</p>}
          </section>
        )}
        {carrusel.length > 0 && (
          <section className="pila">
            <div className="seccion-titulo"><h2>Para este momento</h2><Link className="mini" href="/bienestar">Ver todo</Link></div>
            <p className="mini">Elegido para tu {ahora === "manana" ? "mañana" : ahora === "tarde" ? "tarde" : "noche"}{porque ? ` · ${porque.charAt(0).toLowerCase()}${porque.slice(1)}` : ""}.</p>
            <div className="carrusel">
              {carrusel.map((c) => <Cubierta key={c.id} href={`/contenido/${c.id}`} titulo={c.titulo} sub={`${TIPO[c.tipo] ?? ""}${c.duracion_min ? ` · ${c.duracion_min} min` : ""}`} clave={c.id} tono={TONO_SECCION[c.seccion]} portada={c.portada || FOTO_CONTENIDO[c.id] || FOTO_SECCION[c.seccion]} />)}
              <Cubierta href={ahora === "noche" ? "/bienestar/diario/nuevo?tipo=gratitud" : "/bienestar/diario/nuevo?tipo=intencion"} titulo={ahora === "noche" ? "Tres cosas que agradezco" : "Mi intención de hoy"} sub="Escribir · 3 min" clave={`diario-${ahora}`} tono="arena" />
            </div>
          </section>
        )}


        {activas.length > 0 && [0, 1].includes(new Date(hoy + "T12:00:00Z").getUTCDay()) && (
          <Link href="/mi-espacio/semana" className="tarjeta destacada enlace">
            <p className="antetitulo">Tu semana en resumen</p>
            <h3>Mira lo que hiciste por ti estos 7 días</h3>
          </Link>
        )}
        <section className="tarjeta">
          <div className="fila entre"><h3>Tu semana</h3>{activas.length > 0 && <Link className="mini" href="/mi-espacio/progreso">Ver progreso</Link>}</div>
          {activas.length === 0 ? (
            <div className="pila">
              <p className="tenue">Haz tu primera práctica y aquí verás tu avance, día a día.</p>
              {paso && <Link className="boton s" style={{ alignSelf: "flex-start" }} href={paso.href}>Hacer mi primera práctica</Link>}
            </div>
          ) : (<>
            <div className="puntos">
              {Array.from({ length: 7 }, (_, i) => {
                const d = new Date(Date.parse(hoy + "T00:00:00Z") - (6 - i) * 864e5);
                const iso = d.toISOString().slice(0, 10);
                return <span key={iso} className={`punto ${activas.includes(iso) ? "si" : ""}`} title={iso}>{"DLMXJVS"[d.getUTCDay()]}</span>;
              })}
            </div>
            <p className="tenue">Te cuidaste {semana.dias} de los últimos 7 días. {semana.dias < 3 ? "Cada día es una nueva oportunidad para volver, sin culpa." : "Eso es constancia."}</p>
          </>)}
        </section>
      </div>
    </>
  );
}
