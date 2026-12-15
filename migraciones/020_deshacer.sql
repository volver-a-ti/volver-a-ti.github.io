-- Deshace la 020 (AREVALO GROUP). OJO: borra todo lo que se haya escrito en el centro de mando.
-- No toca nada de Volver a Ti.
drop function if exists pedir_informacion(text, uuid, text, text, text, text, text, text);
drop function if exists marca_publica(text);
drop table if exists grupo_contactos;
drop table if exists grupo_metas;
drop table if exists grupo_tareas;
drop table if exists grupo_contenido;
drop table if exists grupo_cuentas;
drop table if exists grupo_marcas;
