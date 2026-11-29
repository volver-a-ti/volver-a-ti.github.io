# Volver a Ti · con Dr. Adam Arévalo

App web privada entre el Dr. Adam Arévalo y cada clienta.

- `index.html`: toda la app (vista clienta y vista del Dr. Adam).
- `config.js`: conexión con la base de datos (Supabase).
- `esquema.sql`: tablas y reglas de privacidad. Cada clienta ve solo lo suyo; el Dr. Adam ve todo.
- `migraciones/`: cambios de base de datos, en orden. Se ejecutan una vez en el SQL Editor de Supabase.

## Pruebas (en local, no tocan la base de datos real)

- `bash pruebas/privacidad.sh`: levanta un Postgres temporal con `esquema.sql` y comprueba con dos cuentas ficticias y una de administración quién puede leer qué (Diario, audios, seguimientos).
- `node pruebas/recorrido.mjs`: recorre la app en Chromium con un Supabase simulado (registro, activación, Diario, «Necesito hablar», «Tras la sesión», recuperación de contraseña, pestañas en 320 px). Deja capturas en `pruebas/capturas/`.

## Plataforma (app para todas las mujeres) · en desarrollo

- `plataforma/`: app Next.js (PWA) que comparte cuentas y base de datos con esta app 1:1. Ver `plataforma/ARQUITECTURA.md`.
- `migraciones/011_plataforma.sql` (estructura, solo aditiva) y `012_contenido_inicial.sql` (contenido provisional). **No ejecutar en producción sin copia de seguridad.**
