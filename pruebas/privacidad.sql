-- Prueba de privacidad (después de la migración 010).
-- Ana y Bea son cuentas ficticias; Adam es la cuenta de administración.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;
\set ana '''cccccccc-0000-0000-0000-00000000000a'''
\set bea '''cccccccc-0000-0000-0000-00000000000b'''
\set adam '''aaaaaaaa-0000-0000-0000-000000000001'''

-- La nota antigua conserva su visibilidad
select t.ok((select compartida from notas where texto = 'Nota antigua de Ana'), 'la nota antigua sigue compartida tras la migración');

-- Archivos que existen en Storage
insert into storage.objects (bucket_id, name) values
 ('recursos', 'cccccccc-0000-0000-0000-00000000000a/voz/enviado.m4a'),
 ('recursos', 'cccccccc-0000-0000-0000-00000000000a/voz/privado.m4a'),
 ('recursos', 'cccccccc-0000-0000-0000-00000000000a/1-guia.pdf'),
 ('recursos', 'cccccccc-0000-0000-0000-00000000000b/1-guia.pdf');

set role authenticated;

-- ===== Ana escribe =====
select t.como(:ana);
insert into notas (clienta_id, texto) values (:ana, 'Privada de Ana (valor por defecto)');
insert into notas (clienta_id, texto, compartida) values (:ana, 'Compartida por Ana', true);
insert into notas (clienta_id, texto, compartida, audio) values (:ana, 'Audio enviado', true, 'cccccccc-0000-0000-0000-00000000000a/voz/enviado.m4a');
insert into notas (clienta_id, texto, compartida, audio) values (:ana, 'Audio no compartido', false, 'cccccccc-0000-0000-0000-00000000000a/voz/privado.m4a');
insert into animo (clienta_id, nivel) values (:ana, 4);
select t.ok((select compartida from notas where texto = 'Privada de Ana (valor por defecto)') = false, 'una nota nueva es «Solo para mí» por defecto');
select t.ok((select count(*) from notas) = 5, 'Ana ve sus 5 notas');
-- Ana no puede escribirse una respuesta «del Dr. Adam»
update notas set respuesta = 'falsa' where texto = 'Compartida por Ana';
select t.ok((select respuesta from notas where texto = 'Compartida por Ana') is null, 'Ana no puede escribir la respuesta del Dr. Adam');
-- Ana no puede escribir a nombre de Bea
do $$ begin
  begin insert into notas (clienta_id, texto) values ('cccccccc-0000-0000-0000-00000000000b', 'suplantación');
        raise exception 'FALLO: Ana pudo crear una nota a nombre de Bea';
  exception when insufficient_privilege then raise notice 'ok  Ana no puede crear notas a nombre de Bea'; end;
end $$;
-- Ana no puede publicarse un seguimiento ni cambiar su estado
do $$ begin
  begin insert into seguimientos (clienta_id, tema) values ('cccccccc-0000-0000-0000-00000000000a', 'x');
        raise exception 'FALLO: Ana pudo crear un seguimiento';
  exception when insufficient_privilege then raise notice 'ok  solo el Dr. Adam crea seguimientos'; end;
end $$;
update perfiles set estado = 'pendiente' where id = :ana;
select t.ok((select estado from perfiles where id = :ana) = 'activa', 'Ana no puede cambiar el estado de su cuenta');

-- ===== Bea no ve nada de Ana =====
select t.como(:bea);
insert into notas (clienta_id, texto, compartida) values (:bea, 'Compartida por Bea', true);
select t.ok((select count(*) from notas where clienta_id = :ana) = 0, 'Bea no ve ninguna nota de Ana');
select t.ok((select count(*) from perfiles where id = :ana) = 0, 'Bea no ve el perfil de Ana');
select t.ok((select count(*) from animo where clienta_id = :ana) = 0, 'Bea no ve el ánimo de Ana');
select t.ok((select count(*) from storage.objects where name like 'cccccccc-0000-0000-0000-00000000000a/%') = 0, 'Bea no puede abrir archivos de Ana');
select t.ok((select count(*) from storage.objects where name like 'cccccccc-0000-0000-0000-00000000000b/%') = 1, 'Bea abre sus propios archivos');
update notas set texto = 'cambiada por Bea' where clienta_id = :ana;
delete from notas where clienta_id = :ana;
reset role;
select t.ok((select count(*) from notas where clienta_id = :ana and texto <> 'cambiada por Bea') = 5, 'Bea no puede cambiar ni borrar notas de Ana');
set role authenticated;

-- ===== El Dr. Adam publica el seguimiento y solo ve lo compartido =====
select t.como(:adam);
insert into practicas (id, clienta_id, tipo, titulo, duracion) values ('dddddddd-0000-0000-0000-000000000001', :ana, 'tarea', 'Un «no» pequeño', '5 min');
insert into seguimientos (id, clienta_id, tema, acuerdo, nota, practica_id)
  values ('eeeeeeee-0000-0000-0000-000000000001', :ana, 'Límites', 'Decir un no pequeño', 'Porque te cuesta elegirte', 'dddddddd-0000-0000-0000-000000000001');
-- Publicar dos veces (doble toque, recarga o reintento) no duplica: mismo id
insert into seguimientos (id, clienta_id, tema, acuerdo, nota, practica_id)
  values ('eeeeeeee-0000-0000-0000-000000000001', :ana, 'Límites', 'Decir un no pequeño (corregido)', 'Porque te cuesta elegirte', 'dddddddd-0000-0000-0000-000000000001')
  on conflict (id) do update set acuerdo = excluded.acuerdo;
select t.ok((select count(*) from seguimientos where clienta_id = :ana) = 1, 'publicar dos veces no duplica el seguimiento');
select t.ok((select count(*) from notas where clienta_id = :ana) = 3, 'el Dr. Adam ve solo las 3 notas compartidas de Ana (incluida la antigua)');
select t.ok((select count(*) from notas where texto in ('Privada de Ana (valor por defecto)', 'Audio no compartido')) = 0, 'el Dr. Adam no ve las notas «Solo para mí»');
select t.ok((select count(*) from notas where clienta_id = :bea) = 1, 'el Dr. Adam ve la nota compartida de Bea');
select t.ok(exists (select 1 from storage.objects where name = 'cccccccc-0000-0000-0000-00000000000a/voz/enviado.m4a'), 'el Dr. Adam puede escuchar el audio que Ana le envió');
select t.ok(not exists (select 1 from storage.objects where name = 'cccccccc-0000-0000-0000-00000000000a/voz/privado.m4a'), 'el Dr. Adam no puede abrir un audio que no le enviaron');
select t.ok(exists (select 1 from storage.objects where name = 'cccccccc-0000-0000-0000-00000000000a/1-guia.pdf'), 'el Dr. Adam abre los archivos que él envió');
select responder_nota((select id from notas where texto = 'Compartida por Ana'), 'Gracias por contármelo');

-- ===== Ana ve su seguimiento; Bea no =====
select t.como(:ana);
select t.ok((select count(*) from seguimientos) = 1 and (select acuerdo from seguimientos) like '%corregido%', 'Ana ve «Lo que acordamos» actualizado');
select t.ok((select respuesta from notas where texto = 'Compartida por Ana') = 'Gracias por contármelo', 'Ana ve la respuesta del Dr. Adam');
select t.como(:bea);
select t.ok((select count(*) from seguimientos) = 0, 'Bea no ve el seguimiento de Ana');
select t.ok((select count(*) from practicas) = 0, 'Bea no ve las prácticas de Ana');

-- ===== Eliminar a una persona =====
select t.como(:bea);
do $$ begin
  begin perform admin_eliminar_persona('cccccccc-0000-0000-0000-00000000000a'); raise exception 'FALLO: Bea pudo eliminar a Ana';
  exception when raise_exception then if sqlerrm like 'FALLO%' then raise; end if; raise notice 'ok  una persona no puede eliminar a otra'; end;
end $$;
select t.como(:adam);
do $$ begin
  begin perform admin_eliminar_persona('aaaaaaaa-0000-0000-0000-000000000001'); raise exception 'FALLO: se pudo eliminar la cuenta de administración';
  exception when raise_exception then if sqlerrm like 'FALLO%' then raise; end if; raise notice 'ok  nunca se puede eliminar la cuenta de administración'; end;
end $$;
select admin_eliminar_persona(:bea);
reset role;
select t.ok(not exists (select 1 from auth.users where id = :bea) and not exists (select 1 from perfiles where id = :bea) and not exists (select 1 from notas where clienta_id = :bea), 'el Dr. Adam elimina a Bea y todo lo suyo desaparece');
select t.ok((select count(*) from notas where clienta_id = :ana) = 5, 'lo de Ana sigue intacto');
set role authenticated;

-- ===== Sin sesión no se ve nada =====
reset role; set role anon; select t.como(null);
select t.ok((select count(*) from notas) = 0 and (select count(*) from seguimientos) = 0 and (select count(*) from perfiles) = 0, 'sin sesión no se ve nada');
reset role;
\echo 'PRIVACIDAD: todas las comprobaciones pasaron'
