import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLICAS = ["/", "/probar", "/entrar", "/registro", "/recuperar", "/auth", "/r/", "/legal", "/api/stripe/webhook", "/sin-conexion", "/metodo"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // Refresca la sesión (no quitar: mantiene vivas las cookies de sesión)
  const { data: { user } } = await sb.auth.getUser();

  const ruta = request.nextUrl.pathname;
  const publica = PUBLICAS.some((p) => (p === "/" ? ruta === "/" : ruta.startsWith(p)));
  if (!user && !publica) {
    const url = request.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = ruta.startsWith("/api") ? "" : `?volver=${encodeURIComponent(ruta)}`;
    if (ruta.startsWith("/api")) return NextResponse.json({ error: "Sin sesión" }, { status: 401 });
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|.*\\.(?:png|jpg|jpeg|webp|svg|ico|mp3|mp4)$).*)"],
};
