import Link from "next/link";
import { sesion } from "@/lib/supabase/server";
import { NuevoReto } from "./NuevoReto";

export default async function Retos() {
  const { sb } = await sesion();
  const { data } = await sb.from("retos").select("id,slug,titulo,duracion_dias,acceso,publicado,provisional,destacado,orden").order("orden");
  return (
    <>
      <div className="fila entre"><h1>Retos</h1></div>
      <p className="tenue">Crea programas ilimitados. Cada día se construye con bloques reutilizables.</p>
      <NuevoReto orden={(data?.length ?? 0) + 1} />
      <table className="tabla tarjeta">
        <thead><tr><th>Reto</th><th>Días</th><th>Acceso</th><th>Estado</th></tr></thead>
        <tbody>{(data ?? []).map((r) => (
          <tr key={r.id}><td><Link href={`/admin/retos/${r.id}`}>{r.titulo}</Link>{r.destacado && " ★"}</td><td>{r.duracion_dias}</td><td>{r.acceso}</td>
            <td>{r.publicado ? "Publicado" : "Borrador"}{r.provisional ? " · provisional" : ""}</td></tr>
        ))}</tbody>
      </table>
    </>
  );
}
