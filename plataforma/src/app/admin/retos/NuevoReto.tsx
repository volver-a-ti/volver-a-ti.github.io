"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseNavegador } from "@/lib/supabase/client";

export const slugDe = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
export function NuevoReto({ orden }: { orden: number }) {
  const router = useRouter();
  const [titulo, setTitulo] = useState(""); const [dias, setDias] = useState(7); const [error, setError] = useState("");
  async function crear() {
    const sb = supabaseNavegador();
    const { data, error } = await sb.from("retos").insert({ titulo, slug: slugDe(titulo), duracion_dias: dias, orden, publicado: false, provisional: true }).select("id").single();
    if (error) { setError(error.code === "23505" ? "Ya existe un reto con un nombre parecido." : "No se pudo crear."); return; }
    await sb.from("reto_dias").insert(Array.from({ length: dias }, (_, i) => ({ reto_id: data.id, dia: i + 1, titulo: `Día ${i + 1}`, bloques: [] })));
    router.push(`/admin/retos/${data.id}`);
  }
  return (
    <div className="tarjeta fila">
      <label className="crece">Nombre del nuevo reto<input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} /></label>
      <label style={{ width: 110 }}>Días<input type="number" min={1} max={365} value={dias} onChange={(e) => setDias(Number(e.target.value))} /></label>
      <button className="boton" disabled={!titulo.trim() || dias < 1} onClick={crear}>Crear</button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
