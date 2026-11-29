import Link from "next/link";
import { Cuenta } from "./Cuenta";
export const metadata = { title: "Cuenta y apariencia" };
export default async function Pagina({ searchParams }: { searchParams: Promise<{ nueva?: string }> }) {
  const { nueva } = await searchParams;
  return (<><Link href="/mi-espacio" className="mini">← Mi espacio</Link><header className="pila"><p className="antetitulo">Cuenta</p><h1>Cuenta y apariencia</h1></header><Cuenta nuevaClave={!!nueva} /></>);
}
