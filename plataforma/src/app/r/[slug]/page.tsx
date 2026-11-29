import { Fondo, FOTO_RETO } from "@/components/Ilustracion";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServidor } from "@/lib/supabase/server";
import { Marca } from "@/components/Icono";

// Página pública de presentación de un reto (para compartir). Solo datos públicos del reto.
async function reto(slug: string) {
  const sb = await supabaseServidor();
  const { data } = await sb.from("retos").select("slug,titulo,subtitulo,descripcion,duracion_dias,semanas,acceso").eq("slug", slug).eq("publicado", true).maybeSingle();
  return data;
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = await reto((await params).slug);
  return r ? { title: r.titulo, description: r.descripcion, openGraph: { title: `${r.titulo} · Volver a Ti`, description: r.descripcion } } : {};
}
export default async function Publica({ params }: { params: Promise<{ slug: string }> }) {
  const r = await reto((await params).slug);
  if (!r) notFound();
  return (
    <main className="app" style={{ paddingBottom: 40 }}>
      <header className="cabecera"><Link href="/" style={{ textDecoration: "none" }}><Marca /></Link><Link className="boton linea s" href="/entrar">Entrar</Link></header>
      <section className="portada" style={{ minHeight: 320 }}>
        <Fondo foto={FOTO_RETO[r.slug]} clave={r.slug} />
        <p className="antetitulo" style={{ color: "var(--champan-suave)" }}>Reto · {r.subtitulo || `${r.duracion_dias} días`}</p>
        <h1 style={{ fontSize: "2.5rem" }}>{r.titulo}</h1>
        <p className="tenue">{r.descripcion}</p>
        <Link className="boton claro" style={{ alignSelf: "flex-start" }} href={`/registro?volver=/retos/${r.slug}`}>{r.acceso === "gratis" ? "Empezar gratis" : "Crear mi cuenta"}</Link>
      </section>
      {(r.semanas as { n: number; titulo: string; descripcion: string }[]).map((s) => (
        <div key={s.n} className="tarjeta"><p className="antetitulo">Semana {s.n}</p><h3>{s.titulo}</h3><p className="tenue">{s.descripcion}</p></div>
      ))}
      <p className="aviso">Volver a Ti es una herramienta de bienestar y educación. No sustituye la atención profesional.</p>
    </main>
  );
}
