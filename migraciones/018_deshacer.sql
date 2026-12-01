-- Deshace la actualización 018. Úsala solo si hay que volver a la versión anterior de la app.
-- Atención: borra los resúmenes del mes y las plantillas de práctica creados después de la 018,
-- y quita el audio de bienvenida de los temas (los archivos de audio siguen guardados en Storage).

drop function if exists resumen_visto(uuid);
drop function if exists tema_escuchado(uuid);
drop table if exists resumenes;
drop table if exists plantillas_practica;

alter table temas drop column if exists audio;
alter table temas drop column if exists audio_seg;
alter table temas drop column if exists escuchado;
alter table biblioteca drop column if exists audio;
alter table biblioteca drop column if exists audio_seg;
alter table biblioteca drop column if exists usos;
alter table biblioteca drop column if exists usado;
alter table push_subs drop column if exists citas;
-- FIN
