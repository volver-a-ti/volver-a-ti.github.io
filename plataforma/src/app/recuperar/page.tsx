import { Suspense } from "react";
import Link from "next/link";
import { Marca } from "@/components/Icono";
import { FormAcceso } from "@/components/FormAcceso";

export const metadata = { title: "Crear una contraseña nueva" };
export default function Pagina() {
  return (
    <main className="app" style={{ paddingBottom: 40 }}>
      <header className="cabecera"><Link href="/" style={{ textDecoration: "none" }}><Marca /></Link></header>
      <div className="pila" style={{ marginTop: 24 }}>
        <h1>Crear una contraseña nueva</h1>
        <p className="tenue">Te enviaremos un enlace a tu correo.</p>
      </div>
      <Suspense><FormAcceso modo="recuperar" /></Suspense>
    </main>
  );
}
