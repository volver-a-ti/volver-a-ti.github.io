import { sesion } from "@/lib/supabase/server";
export default async function Auditoria() {
  const { sb } = await sesion();
  const { data, error } = await sb.from("auditoria").select("id,actor,tabla,accion,fila,creado").order("id", { ascending: false }).limit(200);
  if (error) return <p className="aviso">Sin permiso.</p>;
  const ids = [...new Set((data ?? []).map((a) => a.actor).filter(Boolean))];
  const { data: ps } = ids.length ? await sb.from("perfiles").select("id,nombre,email").in("id", ids) : { data: [] };
  const quien = new Map((ps ?? []).map((p) => [p.id, p.nombre || p.email]));
  return (
    <>
      <h1>Registro de acciones</h1><p className="tenue">Cada cambio del equipo en contenidos, retos, planes y accesos. No se puede editar ni borrar.</p>
      <table className="tabla tarjeta"><thead><tr><th>Fecha</th><th>Quién</th><th>Acción</th><th>Tabla</th><th>Fila</th></tr></thead>
        <tbody>{(data ?? []).map((a) => <tr key={a.id}><td>{new Date(a.creado).toLocaleString("es")}</td><td>{a.actor ? quien.get(a.actor) ?? a.actor.slice(0, 8) : "sistema"}</td><td>{a.accion}</td><td>{a.tabla}</td><td className="mini">{a.fila?.slice(0, 8)}</td></tr>)}</tbody></table>
    </>
  );
}
