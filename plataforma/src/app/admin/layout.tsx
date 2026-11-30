import Link from "next/link";
import { redirect } from "next/navigation";
import { sesion } from "@/lib/supabase/server";
import { Marca } from "@/components/Icono";

export const metadata = { title: "Panel", robots: { index: false } };
export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const { sb } = await sesion();
  const [{ data: editora }, { data: admin }] = await Promise.all([sb.rpc("es_editora"), sb.rpc("es_admin")]);
  if (!editora) redirect("/hoy");
  const enlaces: [string, string, boolean][] = [
    ["/admin", "Resumen", !!admin], ["/admin/retos", "Retos", true], ["/admin/contenidos", "Contenidos", true], ["/admin/mensajes", "Mensajes del día", true],
    ["/admin/solicitudes", "Solicitudes del Método", !!admin], ["/admin/encuentros", "Encuentros en vivo", !!admin], ["/admin/usuarias", "Usuarias", !!admin], ["/admin/planes", "Planes y ajustes", !!admin], ["/admin/auditoria", "Registro de acciones", !!admin],
  ];
  return (
    <div className="panel">
      <nav aria-label="Panel">
        <div style={{ padding: "4px 12px 12px" }}><Marca /></div>
        {enlaces.filter((e) => e[2]).map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}
        <Link href="/hoy" style={{ marginTop: 12 }}>← Volver a la app</Link>
      </nav>
      <main>{children}</main>
    </div>
  );
}
