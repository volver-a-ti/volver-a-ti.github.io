-- Prueba de privacidad de la actualización 017 (Mensajes, respuestas a prácticas, recomendaciones, llaves).
-- Se ejecuta después de privacidad.sql (Ana existe; Bea fue eliminada) con pruebas/privacidad.sh.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;
\set ana '''cccccccc-0000-0000-0000-00000000000a'''
\set cris '''cccccccc-0000-0000-0000-00000000000c'''
\set adam '''aaaaaaaa-0000-0000-0000-000000000001'''

-- Una tercera cuenta ficticia (Cris) para comprobar el aislamiento
insert into auth.users (id, email, raw_user_meta_data) values ('cccccccc-0000-0000-0000-00000000000c', 'cris@prueba.test', '{"nombre":"Cris Prueba"}');
update perfiles set estado = 'activa' where id = :cris;
insert into practicas (id, clienta_id, titulo, tipo) values ('dddddddd-0000-0000-0000-00000000000a', :ana, 'Práctica de Ana', 'tarea');
insert into practicas (id, clienta_id, titulo, tipo) values ('dddddddd-0000-0000-0000-00000000000c', :cris, 'Práctica de Cris', 'tarea');
insert into materiales (id, tipo, titulo, publico, archivo) values ('eeeeeeee-0000-0000-0000-000000000001', 'audio', 'Audio solo para Ana', false, 'biblioteca/solo-ana.m4a');
insert into storage.objects (bucket_id, name) values ('recursos', 'biblioteca/solo-ana.m4a'), ('recursos', 'cccccccc-0000-0000-0000-00000000000a/voz/mensaje.m4a');

set role authenticated;

-- ===== Ana escribe =====
select t.como(:ana);
insert into mensajes (id, clienta_id, de, texto) values ('ffffffff-0000-0000-0000-000000000001', :ana, 'ella', 'Hola, Dr. Adam');
insert into mensajes (clienta_id, de, texto, audio, audio_seg) values (:ana, 'ella', '', 'cccccccc-0000-0000-0000-00000000000a/voz/mensaje.m4a', 42);
do $$ begin
  begin insert into mensajes (id, clienta_id, de, texto) values ('ffffffff-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-00000000000a', 'ella', 'Hola, Dr. Adam');
        raise exception 'FALLO: el mismo mensaje se guardó dos veces';
  exception when unique_violation then raise notice 'ok  reenviar el mismo mensaje no lo duplica'; end;
  begin insert into mensajes (clienta_id, de, texto) values ('cccccccc-0000-0000-0000-00000000000a', 'adam', 'falso');
        raise exception 'FALLO: Ana pudo escribir como el Dr. Adam';
  exception when insufficient_privilege then raise notice 'ok  Ana no puede escribir a nombre del Dr. Adam'; end;
  begin insert into mensajes (clienta_id, de, texto) values ('cccccccc-0000-0000-0000-00000000000c', 'ella', 'suplantación');
        raise exception 'FALLO: Ana pudo escribir en la conversación de Cris';
  exception when insufficient_privilege then raise notice 'ok  Ana no puede escribir en la conversación de otra persona'; end;
  begin insert into mensajes (clienta_id, de, texto, audio) values ('cccccccc-0000-0000-0000-00000000000a', 'ella', '', 'cccccccc-0000-0000-0000-00000000000c/voz/x.m4a');
        raise exception 'FALLO: Ana pudo enlazar un audio de otra carpeta';
  exception when insufficient_privilege then raise notice 'ok  un mensaje solo puede llevar audios de su propia carpeta'; end;
  begin insert into respuestas_practica (clienta_id, practica_id, tipo) values ('cccccccc-0000-0000-0000-00000000000a', 'dddddddd-0000-0000-0000-00000000000c', 'adaptar');
        raise exception 'FALLO: Ana pudo responder a una práctica de Cris';
  exception when insufficient_privilege then raise notice 'ok  Ana solo responde a sus propias prácticas'; end;
end $$;
insert into respuestas_practica (clienta_id, practica_id, tipo, texto) values (:ana, 'dddddddd-0000-0000-0000-00000000000a', 'adaptar', 'Me cuesta hacerla por la mañana');
select t.ok(length(mi_llave()) > 20, 'Ana obtiene su llave para cifrar borradores');
select t.ok(mi_llave() = mi_llave(), 'la llave de Ana es siempre la misma');
update perfiles set nota_bienvenida = 'me la escribo yo' where id = :ana;
select t.ok((select nota_bienvenida from perfiles where id = :ana) = '', 'Ana no puede escribirse la nota personal del Dr. Adam');
select t.ok((select count(*) from materiales where id = 'eeeeeeee-0000-0000-0000-000000000001') = 0, 'antes de recomendárselo, Ana no ve un material privado');

-- ===== El Dr. Adam =====
select t.como(:adam);
select t.ok((select count(*) from mensajes where origen like 'necesito_hablar:%') = (select count(*) from emergencias), 'lo enviado con «Necesito hablar» aparece en Mensajes sin duplicarse');
select t.ok((select count(*) from mensajes where origen like 'necesito_hablar:%' and texto = 'Necesito hablar (prueba)') = 1, 'el mensaje antiguo de «Necesito hablar» se conserva');
select t.ok((select count(*) from mensajes where clienta_id = :ana and de = 'ella' and origen = '') = 2, 'el Dr. Adam ve los mensajes que Ana le envió');
select t.ok((select count(*) from respuestas_practica where clienta_id = :ana and tipo = 'adaptar') = 1, 'el Dr. Adam recibe la petición de adaptar la práctica');
select t.ok((select count(*) from storage.objects where name = 'cccccccc-0000-0000-0000-00000000000a/voz/mensaje.m4a') = 1, 'el Dr. Adam puede escuchar el audio que Ana le envió por Mensajes');
select t.ok((select count(*) from storage.objects where name = 'cccccccc-0000-0000-0000-00000000000a/voz/privado.m4a') = 0, 'el Dr. Adam sigue sin poder abrir un audio que no le enviaron');
select t.ok((select count(*) from notas where clienta_id = :ana and not compartida) = 0, 'el Dr. Adam sigue sin ver las notas «Solo para mí»');
select t.ok((select count(*) from llaves) = 0, 'el Dr. Adam no puede leer la llave de los borradores de nadie');
insert into mensajes (clienta_id, de, texto) values (:ana, 'adam', 'Gracias por escribirme. Lo vemos el jueves.');
update mensajes set leido = true where clienta_id = :ana and de = 'ella';
update respuestas_practica set atendida = true where clienta_id = :ana;
update perfiles set nota_bienvenida = 'Ana, me alegra que estés aquí.' where id = :ana;
insert into recomendaciones (clienta_id, material_id, practica_id) values (:ana, 'eeeeeeee-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-00000000000a');
insert into sesiones (clienta_id, fecha, enlace, zona) values (:ana, '2026-12-10 18:00:00-05', 'https://zoom.us/j/123', 'America/Bogota');

-- ===== Ana ve la respuesta y su recomendación =====
select t.como(:ana);
select t.ok((select count(*) from mensajes where de = 'adam') = 1, 'la respuesta del Dr. Adam llega a la conversación de Ana');
select marcar_mensajes_leidos();
select t.ok((select bool_and(leido) from mensajes where de = 'adam'), 'Ana marca como leída la respuesta');
select t.ok((select nota_bienvenida from perfiles where id = :ana) like 'Ana, me alegra%', 'Ana ve la nota personal del Dr. Adam');
select t.ok((select count(*) from materiales where id = 'eeeeeeee-0000-0000-0000-000000000001') = 1, 'Ana ve el material que le recomendaron');
select t.ok((select count(*) from storage.objects where name = 'biblioteca/solo-ana.m4a') = 1, 'Ana puede abrir el archivo que le recomendaron');
select t.ok((select zona from sesiones where clienta_id = :ana and zona <> '') = 'America/Bogota', 'la cita guarda la zona horaria del Dr. Adam');
update mensajes set texto = 'cambiado' where de = 'adam';
select t.ok((select texto from mensajes where de = 'adam') like 'Gracias%', 'Ana no puede cambiar lo que le escribió el Dr. Adam');

-- ===== Cris no ve nada de Ana =====
select t.como(:cris);
select t.ok((select count(*) from mensajes) = 0, 'Cris no ve los mensajes de Ana');
select t.ok((select count(*) from respuestas_practica) = 0, 'Cris no ve las respuestas de Ana');
select t.ok((select count(*) from recomendaciones) = 0, 'Cris no ve las recomendaciones de Ana');
select t.ok((select count(*) from materiales where id = 'eeeeeeee-0000-0000-0000-000000000001') = 0, 'Cris no ve el material recomendado a Ana');
select t.ok((select count(*) from storage.objects where name = 'biblioteca/solo-ana.m4a') = 0, 'Cris no puede abrir el archivo recomendado a Ana');
select t.ok((select count(*) from llaves) = 0, 'Cris no ve la llave de Ana');
select t.ok(length(mi_llave()) > 20, 'Cris obtiene su propia llave');
select t.ok((select count(*) from llaves) = 1, 'Cris solo ve su llave');
select t.ok((select count(*) from sesiones) = 0, 'Cris no ve las citas de Ana');

-- ===== Sin sesión =====
reset role; set role anon; select t.como(null);
select t.ok((select count(*) from mensajes) = 0 and (select count(*) from respuestas_practica) = 0 and (select count(*) from llaves) = 0, 'sin sesión no se ve nada de lo nuevo');
reset role;
\echo 'PRIVACIDAD 017: todas las comprobaciones pasaron'
