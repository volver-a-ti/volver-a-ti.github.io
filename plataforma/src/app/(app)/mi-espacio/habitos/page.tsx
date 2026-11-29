import Link from "next/link";
import { sesion } from "@/lib/datos";
import { GestorHabitos } from "./GestorHabitos";

export const metadata = { title: "Mis hábitos" };
export default async function Habitos() {
  const { sb } = await sesion();
  const { data } = await sb.from("habitos").select("id,clave,nombre,meta,unidad,momento,activo,orden").order("orden").order("creado");
  return (
    <>
      <Link href="/mi-espacio" className="mini">← Mi espacio</Link>
      <header className="pila"><p className="antetitulo">Mis hábitos</p><h1>Pequeños gestos que te sostienen</h1><p className="tenue">Menos es más. Elige pocos y amables. Si un día no los haces, mañana los retomas.</p></header>
      <GestorHabitos habitos={data ?? []} />
    </>
  );
}
