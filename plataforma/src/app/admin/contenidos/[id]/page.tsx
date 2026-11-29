import Link from "next/link";
import { notFound } from "next/navigation";
import { sesion } from "@/lib/supabase/server";
import { EditorContenido } from "./EditorContenido";

export default async function Contenido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb } = await sesion();
  if (id === "nuevo") return <><Link href="/admin/contenidos" className="mini">← Contenidos</Link><EditorContenido /></>;
  const [{ data: c }, { data: d }] = await Promise.all([sb.from("contenidos").select("*").eq("id", id).maybeSingle(), sb.from("contenido_detalle").select("*").eq("contenido_id", id).maybeSingle()]);
  if (!c) notFound();
  return <><Link href="/admin/contenidos" className="mini">← Contenidos</Link><EditorContenido c={c} d={d ?? { media: null, cuerpo: {} }} /></>;
}
