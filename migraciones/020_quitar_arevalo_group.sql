-- Quita por completo AREVALO GROUP de la base de datos (se retiró de la app el 2026-12-16).
-- Borra solo lo que creó la 020 (tablas grupo_* y las dos funciones de la página /info).
-- No toca nada de Volver a Ti. Si la 020 nunca se ejecutó, no hace nada. Se puede ejecutar más de una vez.
drop function if exists pedir_informacion(text, uuid, text, text, text, text, text, text);
drop function if exists marca_publica(text);
drop table if exists grupo_contactos;
drop table if exists grupo_metas;
drop table if exists grupo_tareas;
drop table if exists grupo_contenido;
drop table if exists grupo_cuentas;
drop table if exists grupo_marcas;
