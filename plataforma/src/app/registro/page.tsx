import { Suspense } from "react";
import Link from "next/link";
import { Marca } from "@/components/Icono";
import { FormAcceso } from "@/components/FormAcceso";

export const metadata = { title: "Empieza a volver a ti" };
export default function Pagina() {
  return (
    <main className="app" style={{ paddingBottom: 40 }}>
      <header className="cabecera"><Link href="/" style={{ textDecoration: "none" }}><Marca /></Link></header>
      <div className="pila" style={{ marginTop: 24 }}>
        <h1>Empieza a volver a ti</h1>
        <p className="tenue">Crea tu cuenta gratuita. Solo te pediremos lo necesario.</p>
      </div>
      <Suspense><FormAcceso modo="registro" /></Suspense>
    </main>
  );
}
