"use client";
import { useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/client";

/** Sube un archivo a Storage. Devuelve la ruta interna (privado) o la URL pública (portadas). */
export function SubirArchivo({ bucket, carpeta, texto, alSubir, publico, aceptar }: { bucket: "contenido" | "portadas"; carpeta: string; texto: string; alSubir: (ruta: string) => void; publico?: boolean; aceptar?: string }) {
  const [estado, setEstado] = useState("");
  return (
    <label className="boton sutil s" style={{ cursor: "pointer", flexDirection: "row" }}>
      {estado || texto}
      <input type="file" className="sr" accept={aceptar} onChange={async (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        if (f.size > 500 * 1024 * 1024) { setEstado("Archivo demasiado grande"); return; }
        setEstado("Subiendo…");
        const nombre = f.name.toLowerCase().normalize("NFD").replace(/[^a-z0-9.]+/g, "-");
        const ruta = `${carpeta}/${Date.now()}-${nombre}`;
        const sb = supabaseNavegador();
        const { error } = await sb.storage.from(bucket).upload(ruta, f, { upsert: false, contentType: f.type });
        if (error) { setEstado("Error al subir"); return; }
        alSubir(publico ? sb.storage.from(bucket).getPublicUrl(ruta).data.publicUrl : ruta);
        setEstado("Subido ✓");
      }} />
    </label>
  );
}
