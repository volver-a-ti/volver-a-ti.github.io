import Link from "next/link";
import { sesion } from "@/lib/supabase/server";

export default async function Contenidos({ searchParams }: { searchParams: Promise<{ seccion?: string }> }) {
  const { seccion } = await searchParams;
  const { sb } = await sesion();
  let q = sb.from("contenidos").select("id,titulo,tipo,seccion,categoria,acceso,publicado,publicar_en,provisional").order("seccion").order("orden").order("titulo");
  if (seccion) q = q.eq("seccion", seccion);
  const { data } = await q;
  const ahora = new Date().toISOString();
  return (
    <>
      <div className="fila entre"><h1>Contenidos</h1><Link className="boton" href="/admin/contenidos/nuevo">+ Nuevo contenido</Link></div>
      <div className="opciones">{["", "descansa", "respira", "nutre", "muevete", "interior", "biblioteca"].map((s) => <Link key={s} className="opcion" aria-pressed={(seccion ?? "") === s} style={{ textDecoration: "none" }} href={s ? `/admin/contenidos?seccion=${s}` : "/admin/contenidos"}>{s || "Todos"}</Link>)}</div>
      <table className="tabla tarjeta">
        <thead><tr><th>Título</th><th>Tipo</th><th>Sección</th><th>Acceso</th><th>Estado</th></tr></thead>
        <tbody>{(data ?? []).map((c) => (
          <tr key={c.id}><td><Link href={`/admin/contenidos/${c.id}`}>{c.titulo}</Link></td><td>{c.tipo}</td><td>{c.seccion}{c.categoria ? ` · ${c.categoria}` : ""}</td><td>{c.acceso}</td>
            <td>{!c.publicado ? "Borrador" : c.publicar_en > ahora ? `Programado ${new Date(c.publicar_en).toLocaleDateString("es")}` : "Publicado"}{c.provisional ? " · provisional" : ""}</td></tr>
        ))}</tbody>
      </table>
    </>
  );
}
