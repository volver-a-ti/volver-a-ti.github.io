-- Prueba de privacidad del Diario y de los datos de cada persona.
-- Dos cuentas ficticias (Ana y Bea) y una cuenta de administración (Dr. Adam).
-- Se ejecuta con pruebas/privacidad.sh. Cualquier fallo detiene la prueba con «FALLO: …».
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = warning;

create schema t;
create function t.ok(cond boolean, msg text) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FALLO: %', msg; end if; raise notice 'ok  %', msg; end $$;
grant usage on schema t to anon, authenticated; grant execute on function t.ok(boolean, text) to anon, authenticated;
create function t.como(uid uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), false); end $$;
grant execute on function t.como(uuid) to anon, authenticated;

-- Cuentas ficticias
insert into auth.users (id, email, raw_user_meta_data) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'adam@prueba.test', '{"nombre":"Adam"}'),
 ('cccccccc-0000-0000-0000-00000000000a', 'ana@prueba.test',  '{"nombre":"Ana Prueba"}'),
 ('cccccccc-0000-0000-0000-00000000000b', 'bea@prueba.test',  '{"nombre":"Bea Prueba"}');
insert into admins values ('aaaaaaaa-0000-0000-0000-000000000001');
select t.como('aaaaaaaa-0000-0000-0000-000000000001');
update perfiles set estado = 'activa' where id <> 'aaaaaaaa-0000-0000-0000-000000000001';

-- Nota antigua de Ana, creada antes de la migración 010 (el valor por defecto era «compartida»)
set role authenticated;
select t.como('cccccccc-0000-0000-0000-00000000000a');
insert into notas (clienta_id, texto) values ('cccccccc-0000-0000-0000-00000000000a', 'Nota antigua de Ana');
reset role;
