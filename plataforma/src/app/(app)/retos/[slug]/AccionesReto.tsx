"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseNavegador, hoyISO } from "@/lib/supabase/client";
import { registrar } from "@/lib/eventos";
import { pagar } from "@/lib/pagar";

type Props = {
  reto: { id: string; slug: string; acceso: string; precio_cents: number | null; incluido_en: string | null; titulo: string };
  puede: boolean; completado: boolean; hechos: number; total: number;
  inscripcion: { id: string; inicio: string; estado: string; edicion_id: string | null } | null;
  ediciones: { id: string; nombre: string; inicio: string; cupo: number | null }[];
};
const dinero = (c: number) => new Intl.NumberFormat("es", { style: "currency", currency: "USD" }).format(c / 100);

export function AccionesReto({ reto, puede, completado, inscripcion, ediciones, hechos, total }: Props) {
  const sb = supabaseNavegador();
  const router = useRouter();
  const [error, setError] = useState(""); const [ocupado, setOcupado] = useState(false);

  async function empezar(edicion?: { id: string; inicio: string }) {
    setOcupado(true); setError("");
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return;
    const { error } = await sb.from("inscripciones").insert({ user_id: user.id, reto_id: reto.id, edicion_id: edicion?.id ?? null, inicio: edicion?.inicio ?? hoyISO() });
    setOcupado(false);
    if (error) { setError(error.code === "23505" ? "Ya estás en este reto." : "No pudimos inscribirte. Inténtalo de nuevo."); return; }
    registrar("iniciar_reto", { reto: reto.slug, grupal: !!edicion });
    if (!edicion || edicion.inicio <= hoyISO()) router.push(`/retos/${reto.slug}/dia/1`);
    router.refresh();
  }
  async function cambiarEstado(estado: string) {
    if (!inscripcion) return;
    await sb.from("inscripciones").update({ estado }).eq("id", inscripcion.id);
    router.refresh();
  }

  if (!puede) {
    return (
      <section className="tarjeta suave pila">
        <p className="tenue">Puedes ver el <Link href={`/retos/${reto.slug}/dia/1`}>día 1 como muestra</Link>.</p>
        {reto.acceso === "pago" ? (
          <>
            <button className="boton ancho" disabled={ocupado} onClick={async () => { setOcupado(true); setError(await pagar({ tipo: "reto", retoId: reto.id }) ?? ""); setOcupado(false); }}>
              Acceder al programa{reto.precio_cents ? ` · ${dinero(reto.precio_cents)}` : ""}
            </button>
            {reto.incluido_en && <p className="mini">También incluido en <Link href="/mi-espacio/membresia">Volver a Ti {reto.incluido_en === "plus" ? "Plus" : "Premium"}</Link>.</p>}
          </>
        ) : reto.acceso === "programa" ? (
          <p className="tenue">Este reto es exclusivo para participantes de un programa especial.</p>
        ) : (
          <Link className="boton ancho" href="/mi-espacio/membresia">Desbloquear con Volver a Ti {reto.acceso === "plus" ? "Plus" : "Premium"}</Link>
        )}
        {error && <p className="error">{error}</p>}
      </section>
    );
  }
  if (inscripcion) {
    const futura = inscripcion.inicio > hoyISO();
    return (
      <section className="tarjeta pila">
        <div className="fila entre"><span className="antetitulo">{inscripcion.estado === "pausada" ? "En pausa" : "En curso"}</span><span className="mini">{hechos} de {total} días</span></div>
        <div className="barra-progreso"><span style={{ width: `${(hechos / total) * 100}%` }} /></div>
        {futura && <p className="tenue">Tu edición grupal empieza el {new Date(inscripcion.inicio + "T12:00:00").toLocaleDateString("es", { day: "numeric", month: "long" })}.</p>}
        <div className="fila">
          {inscripcion.estado === "pausada"
            ? <button className="boton s" onClick={() => cambiarEstado("activa")}>Retomar</button>
            : <button className="boton sutil s" onClick={() => cambiarEstado("pausada")}>Pausar</button>}
          <button className="enlace-texto mini" onClick={() => confirm("¿Dejar este reto? Tus respuestas se conservan y podrás empezarlo de nuevo cuando quieras.") && cambiarEstado("abandonada")}>Dejar el reto</button>
        </div>
        <p className="mini">Si se te pasa un día, no pasa nada: puedes recuperarlo cuando quieras.</p>
      </section>
    );
  }
  return (
    <section className="tarjeta pila">
      {completado && <p className="tenue">Ya completaste este reto. <Link href={`/retos/${reto.slug}/certificado`}>Ver tu certificado</Link></p>}
      <button className="boton ancho" disabled={ocupado} onClick={() => empezar()}>{completado ? "Hacerlo de nuevo" : "Comenzar hoy"}</button>
      {ediciones.length > 0 && (
        <div className="pila">
          <p className="mini">O únete a una edición grupal:</p>
          {ediciones.map((e) => (
            <button key={e.id} className="boton linea" disabled={ocupado} onClick={() => empezar(e)}>
              {e.nombre} · empieza el {new Date(e.inicio + "T12:00:00").toLocaleDateString("es", { day: "numeric", month: "long" })}
            </button>
          ))}
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
