-- Deshace la actualización 017. Úsala solo si hay que volver a la versión anterior de la app.
-- Atención: borra los mensajes, respuestas a prácticas, recomendaciones y llaves creados DESPUÉS de la 017
-- (los mensajes de «Necesito hablar» siguen guardados en la tabla emergencias, que la 017 no tocó).
-- Los borradores que una persona tenga sin guardar en su teléfono dejarán de poder abrirse.

drop policy if exists r_rec on storage.objects;
drop policy if exists rec on materiales;
drop policy if exists r_sel on storage.objects;
create policy r_sel on storage.objects for select using (bucket_id = 'recursos' and (
  (storage.foldername(objects.name))[1] = auth.uid()::text
  or (es_admin() and ((storage.foldername(objects.name))[2] is distinct from 'voz'
      or exists (select 1 from public.notas n where n.audio = objects.name and n.compartida)))));

drop function if exists mi_llave();
drop function if exists marcar_mensajes_leidos();
drop table if exists llaves;
drop table if exists recomendaciones;
drop table if exists respuestas_practica;
drop table if exists mensajes;

drop trigger if exists proteger_nota_bienvenida on perfiles;
drop function if exists proteger_nota_bienvenida();

alter table push_subs drop column if exists recordatorio;
alter table push_subs drop column if exists novedades;
alter table ajustes drop column if exists plazo_activacion;
alter table ajustes drop column if exists aviso_whatsapp;
alter table perfiles drop column if exists nota_bienvenida;
alter table notas drop column if exists titulo;
alter table recursos drop column if exists duracion;
alter table sesiones drop column if exists zona;
alter table practicas drop column if exists adapta_de;
alter table practicas drop column if exists cuando;
alter table practicas drop column if exists para_que;
alter table seguimientos drop column if exists editado;
alter table seguimientos drop column if exists retomar;
alter table seguimientos drop column if exists trabajamos;
-- FIN
