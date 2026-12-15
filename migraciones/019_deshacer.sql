-- Deshace la 019: el reloj vuelve a revisar cada hora y se quitan «recordado», «gcal_uid» y la tabla calendario.
-- Las citas que ya llegaron de Google Calendar se quedan en la app como citas normales.
select cron.unschedule('volver-avisos') where exists (select 1 from cron.job where jobname = 'volver-avisos');
select cron.schedule('volver-avisos', '0 * * * *', $c$ select net.http_post(url := 'https://tjhktmepzufgkqvkrswp.supabase.co/functions/v1/avisos', headers := jsonb_build_object('Content-Type', 'application/json', 'x-clave', (select clave from public.push_config where id = 1)), body := '{"tipo":"diario"}'::jsonb) $c$);
alter table sesiones drop column if exists recordado;
drop index if exists sesiones_gcal_uid;
alter table sesiones drop column if exists gcal_uid;
drop table if exists calendario;
