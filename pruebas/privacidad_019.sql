-- Prueba de privacidad de la actualización 019 (recordatorio por WhatsApp y citas desde Google Calendar).
-- Se ejecuta después de privacidad_018.sql con pruebas/privacidad.sh.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;
\set ana '''cccccccc-0000-0000-0000-00000000000a'''
\set cris '''cccccccc-0000-0000-0000-00000000000c'''
\set adam '''aaaaaaaa-0000-0000-0000-000000000001'''
set role authenticated;

-- ===== El Dr. Adam conecta su calendario y marca un recordatorio enviado =====
select t.como(:adam);
update calendario set ical = 'https://calendar.google.com/calendar/ical/x/private-secreta/basic.ics' where id = 1;
select t.ok((select ical from calendario where id = 1) like '%private-secreta%', 'el Dr. Adam guarda la dirección de su Google Calendar');
insert into sesiones (id, clienta_id, fecha, gcal_uid) values ('99999999-0000-0000-0000-0000000000c1', :ana, now() + interval '2 hours', 'uid-ana@google.com');
update sesiones set recordado = now() where id = '99999999-0000-0000-0000-0000000000c1';
select t.ok((select recordado is not null from sesiones where id = '99999999-0000-0000-0000-0000000000c1'), 'el Dr. Adam marca que ya le envió el recordatorio');

-- ===== Ana ve su cita, pero no el calendario del Dr. Adam =====
select t.como(:ana);
select t.ok((select count(*) from calendario) = 0, 'Ana no ve la dirección del calendario del Dr. Adam');
update calendario set ical = 'https://calendar.google.com/otro' where id = 1;
select t.ok((select count(*) from sesiones where id = '99999999-0000-0000-0000-0000000000c1') = 1, 'Ana ve la cita que llegó de Google Calendar');
update sesiones set recordado = null where id = '99999999-0000-0000-0000-0000000000c1';

-- ===== Cris no ve nada =====
select t.como(:cris);
select t.ok((select count(*) from calendario) = 0 and (select count(*) from sesiones where id = '99999999-0000-0000-0000-0000000000c1') = 0, 'Cris no ve el calendario ni la cita de Ana');

-- ===== Sin sesión =====
reset role; set role anon; select t.como(null);
select t.ok((select count(*) from calendario) = 0, 'sin sesión no se ve el calendario');
reset role;
select t.ok((select count(*) from cron.job where jobname = 'volver-avisos') = 1, 'el reloj de avisos sigue programado una sola vez');
select t.ok((select ical from calendario where id = 1) like '%private-secreta%', 'nadie más pudo cambiar la dirección del calendario');
select t.ok((select recordado is not null from sesiones where id = '99999999-0000-0000-0000-0000000000c1'), 'Ana no puede cambiar la marca del recordatorio');
\echo 'PRIVACIDAD 019: todas las comprobaciones pasaron'
