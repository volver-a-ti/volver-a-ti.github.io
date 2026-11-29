import { Suspense } from "react";
import Link from "next/link";
import { Marca } from "@/components/Icono";
import { FormAcceso } from "@/components/FormAcceso";

export const metadata = { title: "Te damos la bienvenida" };
export default function Pagina() {
  return (
    <main className="app" style={{ paddingBottom: 40 }}>
      <header className="cabecera"><Link href="/" style={{ textDecoration: "none" }}><Marca /></Link></header>
      <div className="pila" style={{ marginTop: 24 }}>
        <h1>Qué bueno verte de nuevo</h1>
        <p className="tenue">Tu espacio te está esperando.</p>
      </div>
      <Suspense><FormAcceso modo="entrar" /></Suspense>
    </main>
  );
}
