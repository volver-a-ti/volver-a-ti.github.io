import { Fondo, TONO_SECCION, FOTO_SECCION } from "@/components/Ilustracion";
import Link from "next/link";
import { notFound } from "next/navigation";
import { contenidos, nivelActual, rango, sesion, hoyLocal } from "@/lib/datos";
import { SECCIONES } from "@/lib/secciones";
import { Redes } from "@/components/Contacto";
import { ListaContenidos } from "./ListaContenidos";
import { QuePuedoCocinar } from "./QuePuedoCocinar";
import { Icono } from "@/components/Icono";

export default async function Seccion({ params }: { params: Promise<{ seccion: string }> }) {
  const { seccion } = await params;
  const s = SECCIONES[seccion]; if (!s) notFound();
  const [lista, nivel] = await Promise.all([contenidos({ seccion }), nivelActual()]);
  const { sb } = await sesion();
  const { data: favs } = await sb.from("favoritos").select("contenido_id");
  const favoritos = (favs ?? []).map((f) => f.contenido_id as string);

  let extra: React.ReactNode = null;
  if (seccion === "descansa") {
    const hoy = await hoyLocal();
    const desde = new Date(Date.parse(hoy + "T00:00:00Z") - 13 * 864e5).toISOString().slice(0, 10);
    const { data: noches } = await sb.from("sueno").select("fecha,calidad").gte("fecha", desde).order("fecha");
    extra = (
      <Link href="/bienestar/sueno" className="tarjeta enlace">
        <div className="fila entre"><h3>Diario de sueño</h3><Icono n="flecha" t={16} /></div>
        {noches?.length ? <><div className="barras" aria-label="Calidad del sueño en las últimas noches">{noches.map((n) => <span key={n.fecha} style={{ height: `${(n.calidad ?? 0) * 20}%` }} title={`${n.fecha}: ${n.calidad}/5`} />)}</div><p className="mini">Calidad percibida, últimas noches</p></>
          : <p className="tenue">Registra cómo dormiste para ver tus tendencias.</p>}
      </Link>
    );
  }
  if (seccion === "interior") extra = (
    <div className="rejilla">
      <Link href="/bienestar/diario" className="tarjeta enlace"><Icono n="pluma" /><h3>Mi diario</h3><p className="tenue">Privado. Solo para ti.</p></Link>
      <Link href="/bienestar/necesito" className="tarjeta enlace"><Icono n="corazon" /><h3>Lo que necesito hoy</h3><p className="tenue">Te acompañamos según cómo estés.</p></Link>
      <Link href="/bienestar/emociones" className="tarjeta enlace"><Icono n="estrella" /><h3>Mis emociones</h3><p className="tenue">Calendario y patrones.</p></Link>
    </div>
  );
  if (seccion === "biblioteca") extra = <Redes titulo="Más contenido del Dr. Adam" />;
  if (seccion === "nutre") extra = <QuePuedoCocinar recetas={lista.filter((c) => c.tipo === "receta").map((c) => ({ id: c.id, titulo: c.titulo, etiquetas: c.etiquetas }))} />;

  return (
    <>
      <Link href="/bienestar" className="mini">← Bienestar</Link>
      <header className={`portada aparece ${FOTO_SECCION[seccion] ? "con-foto" : ""}`}><Fondo foto={FOTO_SECCION[seccion]} clave={`seccion-${seccion}`} tono={TONO_SECCION[seccion]} luna={seccion === "descansa"} /><p className="antetitulo">{s.titulo}</p><h1>{s.texto}</h1></header>
      {seccion === "muevete" && <p className="aviso">Muévete dentro de un rango cómodo y detente si sientes dolor, mareo o falta de aire. Si estás embarazada, tienes una lesión o una condición de salud, consulta antes con tu profesional de la salud.</p>}
      {extra}
      <ListaContenidos lista={lista} nivel={rango(nivel)} favoritos={favoritos} seccion={seccion} />
    </>
  );
}
