# Volver a Ti · con Dr. Adam Arévalo

App web privada entre el Dr. Adam Arévalo y cada clienta.

- `index.html`: toda la app (vista clienta y vista del Dr. Adam).
- `config.js`: conexión con la base de datos (Supabase).
- `esquema.sql`: tablas y reglas de privacidad. Cada clienta ve solo lo suyo; el Dr. Adam ve todo.
- `migraciones/`: cambios de base de datos, en orden. Se ejecutan una vez en el SQL Editor de Supabase.

## Pruebas (en local, no tocan la base de datos real)

- `bash pruebas/privacidad.sh`: levanta un Postgres temporal con `esquema.sql` y comprueba con dos cuentas ficticias y una de administración quién puede leer qué (Diario, audios, seguimientos).
- `node pruebas/recorrido.mjs`: recorre la app en Chromium con un Supabase simulado (`pruebas/motor_simulado.js`, mismas reglas de privacidad) y los 9 recorridos de aceptación: registro sin WhatsApp y activación, acuerdo y práctica tras la sesión y petición de adaptarla, cita en otra zona horaria, lectura → diario y privacidad, borrador protegido al cambiar de cuenta, mensajes con fallo y reintento, cuenta con semanas de historial, móvil pequeño con teclado y texto ampliado, guías de instalación y recuperación de acceso. Deja capturas en `pruebas/capturas/`. Con `DEPURAR=1` muestra el texto de la pantalla cuando algo falla.
- `node pruebas/vista_previa.mjs salida.html`: construye una vista previa de la app que funciona sola en el navegador, con cuentas y datos ficticios.

## Actualización 017 (Hoy, Mi proceso, Mensajes, citas con zona horaria)

1. En Supabase → SQL Editor, ejecutar `migraciones/017_hoy_mensajes_y_proceso.sql` (solo añade; la app anterior sigue funcionando). Para deshacer: `migraciones/017_deshacer.sql`.
2. Volver a desplegar la función `avisos` (`supabase/functions/avisos/index.ts`): respeta la pausa del recordatorio y de los avisos de contenido nuevo.
3. En Supabase → Authentication → URL Configuration: Site URL `https://app.dradamarevalo.com` y añadirla en Redirect URLs (enlaces de recuperación y confirmación).
4. Publicar la app (fusionar en `main`). Enlace directo de registro: `https://app.dradamarevalo.com/crear-mi-espacio`.

## Actualización 018 (resumen del mes, audio de cada tema, aviso antes de la cita, plantillas, página del programa)

1. En Supabase → SQL Editor, ejecutar `migraciones/018_resumen_audio_citas_plantillas.sql` (solo añade). Para deshacer: `migraciones/018_deshacer.sql`.
2. Volver a desplegar la función `avisos`: añade el aviso discreto el día antes de cada cita (sin hora ni lugar en la pantalla bloqueada).
3. Publicar la app (fusionar en `main`). La página del programa queda en `https://app.dradamarevalo.com/programa`.

## Plataforma (app para todas las mujeres) · en desarrollo

- `plataforma/`: app Next.js (PWA) que comparte cuentas y base de datos con esta app 1:1. Ver `plataforma/ARQUITECTURA.md`.
- `migraciones/011_plataforma.sql` (estructura, solo aditiva) y `012_contenido_inicial.sql` (contenido provisional). **No ejecutar en producción sin copia de seguridad.**

## AREVALO GROUP (`/grupo`): centro de mando del Dr. Adam

Todas sus marcas en un solo lugar (Dr. Adam Arévalo, Método Volver a Ti, Arevalo Media, Arevalo Mind, Arevalo Experience): contenido por plataforma (calendario y tablero de la idea a publicado), piezas que «alimentan» a otras marcas, cuentas de cada marca, tareas y lanzamientos/metas. Misma cuenta y base de datos; solo entra la cuenta de administración.

Del contenido al panel: `/info?m=<marca>&c=<pieza>&o=<plataforma>` es una página pública para pedir información con el estilo de cada marca. Lo que se envía llega a «Interesados» en `/grupo` (con la pieza de la que vino y un WhatsApp ya escrito). Solo se puede escribir a través de la función `pedir_informacion` (valida, evita repeticiones y limita a 60 por hora); nadie sin cuenta de administración puede leerlo.

1. En Supabase → SQL Editor, ejecutar `migraciones/020_arevalo_group.sql` (solo añade tablas nuevas `grupo_*`). Para deshacer: `migraciones/020_deshacer.sql`.
2. Publicar (fusionar en `main`). Queda en `https://app.dradamarevalo.com/grupo`.
- Pruebas: `node pruebas/grupo.mjs` (recorrido con datos ficticios) y los pasos 9–10 de `bash pruebas/privacidad.sh`.
