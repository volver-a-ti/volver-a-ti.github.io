-- Pruebas de la migración 016: solicitudes del Método y encuentros en vivo (stack local).
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email, raw_user_meta_data, aud, role, instance_id) values
 ('00000000-0000-0000-0000-0000000000e1','eva@prueba.local','{"nombre":"Eva","origen":"app"}','authenticated','authenticated','00000000-0000-0000-0000-000000000000'),
 ('00000000-0000-0000-0000-0000000000e2','pia@prueba.local','{"nombre":"Pía","origen":"app"}','authenticated','authenticated','00000000-0000-0000-0000-000000000000'),
 ('00000000-0000-0000-0000-0000000000ae','adm@prueba.local','{"nombre":"Adm"}','authenticated','authenticated','00000000-0000-0000-0000-000000000000');
insert into admins values ('00000000-0000-0000-0000-0000000000ae');
insert into accesos_manuales (user_id, nivel, motivo) values ('00000000-0000-0000-0000-0000000000e2', 'premium', 'prueba');

create function pg_temp.como(u text) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.anonimo() returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
  execute 'set local role anon';
end $$;
create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$ begin
  if not cond then raise exception 'FALLA: %', msg; end if; raise notice 'ok  %', msg; end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

-- 1. Solicitudes: sin cuenta y con cuenta se pueden enviar, pero no leer
select pg_temp.anonimo();
insert into solicitudes_metodo (nombre, contacto, motivo) values ('Visitante', '+34 600 000 000', 'Quiero información');
select pg_temp.ok((select count(*) from solicitudes_metodo) = 0, 'sin cuenta: envía la solicitud pero no puede leer ninguna');
do $$ begin
  begin insert into solicitudes_metodo (nombre, contacto, estado) values ('X', 'x@x.x', 'aceptada'); raise exception 'FALLA: se pudo enviar ya aceptada';
  exception when insufficient_privilege then raise notice 'ok  nadie puede enviar su solicitud ya «aceptada»'; end;
  begin insert into solicitudes_metodo (user_id, nombre, contacto) values ('00000000-0000-0000-0000-0000000000e1', 'X', 'x@x.x'); raise exception 'FALLA: anónimo se hizo pasar por Eva';
  exception when insufficient_privilege then raise notice 'ok  sin cuenta no se puede firmar como otra persona'; end;
end $$;
reset role;

select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
insert into solicitudes_metodo (user_id, nombre, contacto) values (auth.uid(), 'Eva', 'eva@prueba.local');
select pg_temp.ok((select count(*) from solicitudes_metodo) = 0, 'Eva envía su solicitud pero no ve ninguna (tampoco la suya)');
update solicitudes_metodo set estado = 'aceptada';
reset role;
select pg_temp.ok((select count(*) from solicitudes_metodo where estado = 'aceptada') = 0, 'Eva no puede cambiar el estado de ninguna solicitud');

select pg_temp.como('00000000-0000-0000-0000-0000000000ae');
select pg_temp.ok((select count(*) from solicitudes_metodo) >= 2, 'administración ve las solicitudes');
update solicitudes_metodo set estado = 'contactada', nota_interna = 'Le escribí' where nombre = 'Eva';
select pg_temp.ok((select estado from solicitudes_metodo where nombre = 'Eva') = 'contactada', 'administración gestiona el estado');

-- 2. Encuentros: la administración programa; todas ven fecha y título; el enlace, solo Premium
insert into encuentros (id, titulo, fecha) values ('00000000-0000-0000-0000-0000000000f1', 'Encuentro de prueba', now() + interval '2 days');
insert into encuentro_enlaces (encuentro_id, enlace) values ('00000000-0000-0000-0000-0000000000f1', 'https://zoom.example/abc');
reset role;
-- Aunque alguien conceda permisos generales sobre las tablas, la regla por filas sigue protegiendo el enlace
grant select, insert, update, delete on encuentros, encuentro_enlaces to anon, authenticated;

select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
select pg_temp.ok((select titulo from encuentros where id = '00000000-0000-0000-0000-0000000000f1') = 'Encuentro de prueba', 'cuenta gratis ve título y fecha del encuentro');
select pg_temp.ok((select count(*) from encuentro_enlaces) = 0, 'cuenta gratis no ve el enlace');
do $$ begin
  begin insert into encuentros (titulo, fecha) values ('Falso', now()); raise exception 'FALLA: cuenta gratis creó un encuentro';
  exception when insufficient_privilege then raise notice 'ok  cuenta gratis no puede crear encuentros'; end;
  begin insert into encuentro_enlaces (encuentro_id, enlace) values ('00000000-0000-0000-0000-0000000000f1', 'https://x.example'); raise exception 'FALLA: cuenta gratis puso un enlace';
  exception when insufficient_privilege or unique_violation then raise notice 'ok  cuenta gratis no puede poner enlaces'; end;
end $$;
reset role;

select pg_temp.como('00000000-0000-0000-0000-0000000000e2');
select pg_temp.ok((select enlace from encuentro_enlaces where encuentro_id = '00000000-0000-0000-0000-0000000000f1') = 'https://zoom.example/abc', 'cuenta Premium ve el enlace');
update encuentro_enlaces set enlace = 'https://malo.example';
reset role;
select pg_temp.ok((select enlace from encuentro_enlaces) = 'https://zoom.example/abc', 'cuenta Premium no puede cambiar el enlace');

select pg_temp.anonimo();
select pg_temp.ok((select count(*) from encuentros) >= 1, 'sin cuenta se ve la invitación al encuentro');
select pg_temp.ok((select count(*) from encuentro_enlaces) = 0, 'sin cuenta no se ve el enlace');
reset role;
rollback;
