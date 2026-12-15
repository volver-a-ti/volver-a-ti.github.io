-- 019 (2026-12-15): recordatorio por WhatsApp 3 h 30 min antes de cada sesión.
-- 3 h 30 min antes de cada sesión, al teléfono del Dr. Adam le llega un aviso: «Laura: su sesión es hoy a las 18:00».
-- Al tocarlo se abre su panel con el mensaje de WhatsApp ya escrito; él solo pulsa «Abrir WhatsApp» y «Enviar».
-- Solo AÑADE una columna y hace que el reloj revise cada 5 minutos (antes, cada hora). No borra nada.
-- Se puede ejecutar más de una vez sin duplicar nada.
-- Para deshacerla: migraciones/019_deshacer.sql

-- ===== 1. Cuándo se le envió el recordatorio de esa sesión (vacío = aún no) =====
alter table sesiones add column if not exists recordado timestamptz;

-- ===== 2. El reloj revisa cada 5 minutos, para que el aviso llegue a tiempo =====
-- (Los demás avisos no se repiten: cada uno se envía una sola vez al día.)
select cron.unschedule('volver-avisos') where exists (select 1 from cron.job where jobname = 'volver-avisos');
select cron.schedule('volver-avisos', '*/5 * * * *', $c$ select net.http_post(url := 'https://tjhktmepzufgkqvkrswp.supabase.co/functions/v1/avisos', headers := jsonb_build_object('Content-Type', 'application/json', 'x-clave', (select clave from public.push_config where id = 1)), body := '{"tipo":"diario"}'::jsonb) $c$);
