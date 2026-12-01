-- Prueba de privacidad de la actualización 018 (resumen del mes, audio de cada tema, plantillas de práctica).
-- Se ejecuta después de privacidad_017.sql (Ana y Cris existen) con pruebas/privacidad.sh.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;
\set ana '''cccccccc-0000-0000-0000-00000000000a'''
\set cris '''cccccccc-0000-0000-0000-00000000000c'''
\set adam '''aaaaaaaa-0000-0000-0000-000000000001'''

insert into storage.objects (bucket_id, name) values ('recursos', 'cccccccc-0000-0000-0000-00000000000a/temas/bienvenida.m4a'), ('recursos', 'plantillas/limites.m4a');
set role authenticated;

-- ===== El Dr. Adam prepara =====
select t.como(:adam);
insert into resumenes (id, clienta_id, mes, texto) values ('99999999-0000-0000-0000-000000000001', :ana, '2026-11-01', 'Borrador: aún no publicado');
insert into resumenes (id, clienta_id, mes, texto, publicado) values ('99999999-0000-0000-0000-000000000002', :ana, '2026-10-01', 'Ana, este mes trabajamos tus límites.', now());
insert into temas (id, clienta_id, titulo, audio, audio_seg) values ('99999999-0000-0000-0000-0000000000aa', :ana, 'Poner límites', 'cccccccc-0000-0000-0000-00000000000a/temas/bienvenida.m4a', 95);
insert into plantillas_practica (tipo, titulo, duracion) values ('respiracion', 'Respiración 4-7-8', '5 min');
update biblioteca set audio = 'plantillas/limites.m4a', usos = usos + 1, usado = now() where titulo = (select titulo from biblioteca limit 1);
do $$ begin
  begin insert into resumenes (clienta_id, mes, texto) values ('cccccccc-0000-0000-0000-00000000000a', '2026-11-15', 'x');
        raise exception 'FALLO: se guardó un resumen con un día que no es el primero del mes';
  exception when check_violation then raise notice 'ok  el resumen siempre es de un mes entero'; end;
  begin insert into resumenes (clienta_id, mes, texto) values ('cccccccc-0000-0000-0000-00000000000a', '2026-11-01', 'otro');
        raise exception 'FALLO: dos resúmenes del mismo mes';
  exception when unique_violation then raise notice 'ok  un solo resumen por persona y mes'; end;
end $$;
select t.ok((select count(*) from plantillas_practica) >= 1, 'el Dr. Adam guarda plantillas de práctica');

-- ===== Ana =====
select t.como(:ana);
select t.ok((select count(*) from resumenes) = 1, 'Ana solo ve el resumen publicado, no el borrador');
select resumen_visto('99999999-0000-0000-0000-000000000002');
select resumen_visto('99999999-0000-0000-0000-000000000001');
update resumenes set texto = 'me lo cambio' where clienta_id = :ana;
do $$ begin
  begin insert into resumenes (clienta_id, mes, texto, publicado) values ('cccccccc-0000-0000-0000-00000000000a', '2026-09-01', 'me lo escribo', now());
        raise exception 'FALLO: Ana pudo escribirse un resumen';
  exception when insufficient_privilege then raise notice 'ok  Ana no puede escribirse un resumen'; end;
  begin insert into plantillas_practica (titulo) values ('x');
        raise exception 'FALLO: Ana pudo crear plantillas';
  exception when insufficient_privilege then raise notice 'ok  Ana no puede crear plantillas'; end;
end $$;
select t.ok((select count(*) from plantillas_practica) = 0, 'Ana no ve las plantillas del Dr. Adam');
select t.ok((select count(*) from biblioteca) = 0, 'Ana no ve las plantillas de tema');
select t.ok((select count(*) from storage.objects where name = 'cccccccc-0000-0000-0000-00000000000a/temas/bienvenida.m4a') = 1, 'Ana puede escuchar el audio de bienvenida de su tema');
select t.ok((select count(*) from storage.objects where name = 'plantillas/limites.m4a') = 0, 'Ana no puede abrir el audio original de una plantilla');
select tema_escuchado('99999999-0000-0000-0000-0000000000aa');
update temas set audio = '' where id = '99999999-0000-0000-0000-0000000000aa';

-- ===== El Dr. Adam comprueba =====
select t.como(:adam);
select t.ok((select visto is not null from resumenes where id = '99999999-0000-0000-0000-000000000002'), 'el Dr. Adam ve que Ana leyó su resumen');
select t.ok((select visto is null from resumenes where id = '99999999-0000-0000-0000-000000000001'), 'un borrador no se puede marcar como leído');
select t.ok((select texto from resumenes where id = '99999999-0000-0000-0000-000000000002') like 'Ana, este mes%', 'Ana no puede cambiar el texto del resumen');
select t.ok((select escuchado is not null from temas where id = '99999999-0000-0000-0000-0000000000aa'), 'el Dr. Adam ve que Ana escuchó el audio del tema');
select t.ok((select audio <> '' from temas where id = '99999999-0000-0000-0000-0000000000aa'), 'Ana no puede quitar el audio del tema');
select t.ok((select count(*) from storage.objects where name = 'plantillas/limites.m4a') = 1, 'el Dr. Adam puede escuchar el audio de su plantilla');
select t.ok((select citas from push_subs limit 1) is not false, 'los avisos de cita vienen activados');

-- ===== Cris no ve nada de Ana =====
select t.como(:cris);
select t.ok((select count(*) from resumenes) = 0, 'Cris no ve los resúmenes de Ana');
select resumen_visto('99999999-0000-0000-0000-000000000002');
select tema_escuchado('99999999-0000-0000-0000-0000000000aa');
select t.ok((select count(*) from storage.objects where name like 'cccccccc-0000-0000-0000-00000000000a/temas/%') = 0, 'Cris no puede escuchar el audio del tema de Ana');

-- ===== Sin sesión =====
reset role; set role anon; select t.como(null);
select t.ok((select count(*) from resumenes) = 0 and (select count(*) from plantillas_practica) = 0, 'sin sesión no se ve nada de lo nuevo');
reset role;
\echo 'PRIVACIDAD 018: todas las comprobaciones pasaron'
