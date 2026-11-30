import Link from "next/link";
import { sesion } from "@/lib/datos";
import { OBJETIVOS, AREAS } from "@/lib/catalogo";
import { BorrarRespuestas } from "./BorrarRespuestas";

export const metadata = { title: "Mi información" };
const nombre = (lista: readonly (readonly [string, string])[], xs: string[]) => xs.map((x) => lista.find((l) => l[0] === x)?.[1] ?? x).join(", ") || "—";
export default async function Perfil() {
  const { sb, user } = await sesion();
  const { data: b } = await sb.from("perfil_bienestar").select("*").eq("user_id", user.id).maybeSingle();
  const filas: [string, string][] = b ? [
    ["Edad", b.edad ? String(b.edad) : "—"], ["Objetivos", nombre(OBJETIVOS, b.objetivos)], ["Cómo te sentías", b.estado_emocional ?? "—"],
    ["Descanso", b.descanso ?? "—"], ["Actividad física", b.actividad ?? "—"], ["Alimentación", b.alimentacion ?? "—"],
    ["Tiempo al día", b.minutos_dia ? `${b.minutos_dia} min` : "—"], ["Áreas", nombre(AREAS, b.areas)],
    ["Horarios", [b.hora_manana?.slice(0, 5), b.hora_noche?.slice(0, 5)].filter(Boolean).join(" · ") || "—"],
  ] : [];
  return (
    <>
      <Link href="/mi-espacio" className="mini">← Mi espacio</Link>
      <header className="pila"><p className="antetitulo">Mi información</p><h1>Lo que nos contaste</h1><p className="tenue">Solo tú puedes ver estas respuestas. Las usamos para personalizar tu plan, nunca para diagnosticar.</p></header>
      <section className="tarjeta">{filas.map(([k, v]) => <div key={k} className="item"><span className="crece mini">{k}</span><span>{v}</span></div>)}</section>
      <Link className="boton linea" href="/bienvenida?editar=1">Responder de nuevo</Link>
      <BorrarRespuestas />
    </>
  );
}
