import Link from "next/link";
import { EditorDiario } from "@/components/EditorDiario";

export const metadata = { title: "Escribir" };
export default async function Nuevo({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const { tipo } = await searchParams;
  return (<><Link href="/bienestar/diario" className="mini">← Mi diario</Link><EditorDiario tipoInicial={tipo} /></>);
}
