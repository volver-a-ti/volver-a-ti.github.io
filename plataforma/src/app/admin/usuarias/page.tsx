import { sesion } from "@/lib/supabase/server";
import { DarAcceso } from "./DarAcceso";

export default async function Usuarias({ searchParams }: { searchParams: Promise<{ q?: string; p?: string }> }) {
  const { q = "", p = "0" } = await searchParams;
  const { sb } = await sesion();
  const desde = Math.max(0, Number(p) || 0) * 50;
  const { data, error } = await sb.rpc("admin_usuarias", { buscar: q.slice(0, 80), limite: 50, desde });
  if (error) return <p className="aviso">Sin permiso.</p>;
  return (
    <>
      <h1>Usuarias</h1>
      <p className="tenue">Datos de cuenta y acceso. Por diseño, aquí no aparece nada del diario, emociones, sueño ni respuestas.</p>
      <form className="fila"><input type="search" name="q" defaultValue={q} placeholder="Buscar por nombre o correo" className="crece" /><button className="boton s">Buscar</button></form>
      <table className="tabla tarjeta">
        <thead><tr><th>Nombre</th><th>Correo</th><th>Origen</th><th>Nivel</th><th>Retos activos</th><th>Alta</th><th></th></tr></thead>
        <tbody>{(data as { id: string; nombre: string; email: string; origen: string; estado: string; nivel: string; creado: string; retos_activos: number }[]).map((u) => (
          <tr key={u.id}><td>{u.nombre || "—"}</td><td>{u.email}</td><td>{u.origen === "app" ? "App" : `1:1 (${u.estado})`}</td><td>{u.nivel}</td><td>{u.retos_activos}</td>
            <td>{new Date(u.creado).toLocaleDateString("es")}</td><td><DarAcceso id={u.id} /></td></tr>
        ))}</tbody>
      </table>
      <div className="fila">{Number(p) > 0 && <a className="boton sutil s" href={`?q=${encodeURIComponent(q)}&p=${Number(p) - 1}`}>Anterior</a>}{(data as unknown[]).length === 50 && <a className="boton sutil s" href={`?q=${encodeURIComponent(q)}&p=${Number(p) + 1}`}>Siguiente</a>}</div>
      <p className="mini">Las clientas del acompañamiento 1:1 se gestionan en su panel de siempre (app del Método Volver a Ti).</p>
    </>
  );
}
