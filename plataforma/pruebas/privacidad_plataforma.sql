-- Pruebas de privacidad y acceso de la plataforma (migración 011) sobre el stack local.
-- Cuentas ficticias: Ana y Bea (app), Carla (clienta 1:1 activa), Adam (admin).
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email, raw_user_meta_data, aud, role, instance_id) values
 ('00000000-0000-0000-0000-00000000000a','ana@prueba.local','{"nombre":"Ana","origen":"app"}','authenticated','authenticated','00000000-0000-0000-0000-000000000000'),
 ('00000000-0000-0000-0000-00000000000b','bea@prueba.local','{"nombre":"Bea","origen":"app"}','authenticated','authenticated','00000000-0000-0000-0000-000000000000'),
 ('00000000-0000-0000-0000-00000000000c','carla@prueba.local','{"nombre":"Carla"}','authenticated','authenticated','00000000-0000-0000-0000-000000000000'),
 ('00000000-0000-0000-0000-0000000000ad','adam@prueba.local','{"nombre":"Adam"}','authenticated','authenticated','00000000-0000-0000-0000-000000000000');
insert into admins values ('00000000-0000-0000-0000-0000000000ad');

create function pg_temp.como(u text) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', u, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$ begin
  if not cond then raise exception 'FALLA: %', msg; end if; raise notice 'ok  %', msg; end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

-- 1. Origen de las cuentas
select pg_temp.ok((select origen from perfiles where email='ana@prueba.local') = 'app', 'cuenta nueva desde la app queda con origen app');
select pg_temp.ok((select origen from perfiles where email='carla@prueba.local') = 'acompanamiento', 'cuenta 1:1 conserva origen acompanamiento');

-- 2. Ana escribe sus datos íntimos
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
insert into diario (user_id, texto) values (auth.uid(), 'Texto íntimo de Ana');
insert into checkins (user_id, animo, emociones) values (auth.uid(), 2, '{triste}');
insert into sueno (user_id, fecha, calidad) values (auth.uid(), current_date, 3);
insert into habitos (user_id, clave, nombre, meta) values (auth.uid(), 'agua', 'Beber agua', 8);
insert into habito_registros (habito_id, user_id, fecha, valor) select id, auth.uid(), current_date, 3 from habitos where clave = 'agua';
insert into perfil_bienestar (user_id, estado_emocional) values (auth.uid(), 'ansiosa');
select pg_temp.ok((select count(*) from diario) = 1, 'Ana ve su diario');
-- no puede cambiarse origen ni estado
update perfiles set origen = 'acompanamiento', estado = 'activa' where id = auth.uid();
select pg_temp.ok((select origen = 'app' and estado = 'pendiente' from perfiles where id = auth.uid()), 'Ana no puede cambiarse origen ni estado');
-- no puede darse una suscripción ni una compra
do $$ begin
  begin insert into suscripciones (user_id, plan, estado) values (auth.uid(), 'premium', 'active'); raise exception 'FALLA: Ana pudo crear una suscripción';
  exception when insufficient_privilege then raise notice 'ok  Ana no puede crearse una suscripción'; end;
  begin insert into compras (user_id, tipo, producto) values (auth.uid(), 'reto', 'x'); raise exception 'FALLA: Ana pudo crear una compra';
  exception when insufficient_privilege then raise notice 'ok  Ana no puede crearse una compra'; end;
  begin insert into accesos_manuales (user_id, nivel) values (auth.uid(), 'premium'); raise exception 'FALLA: Ana pudo darse acceso';
  exception when insufficient_privilege then raise notice 'ok  Ana no puede darse acceso manual'; end;
end $$;
-- no puede registrar hábitos en un hábito ajeno (se comprueba más abajo con Bea)
-- analítica: puede insertar sus eventos pero no leer ninguno
insert into eventos (user_id, nombre) values (auth.uid(), 'abrir_hoy');
select pg_temp.ok((select count(*) from eventos) = 0, 'Ana no puede leer la analítica');
do $$ begin perform metricas_resumen(); raise exception 'FALLA: Ana leyó métricas';
exception when others then if sqlerrm like 'FALLA%' then raise; end if; raise notice 'ok  Ana no puede pedir métricas'; end $$;

-- 3. Niveles de acceso
select pg_temp.ok(nivel_acceso() = 'gratis', 'Ana es nivel gratis');
select pg_temp.ok((select count(*) from contenidos) > 10, 'Ana ve las fichas de contenido');
select pg_temp.ok((select count(*) from contenido_detalle d join contenidos c on c.id = d.contenido_id where c.acceso = 'gratis') > 0, 'Ana abre el detalle de contenido gratis');
select pg_temp.ok((select count(*) from contenido_detalle d join contenidos c on c.id = d.contenido_id where c.acceso <> 'gratis') = 0, 'Ana NO abre contenido Plus/Premium');
select pg_temp.ok((select count(*) from reto_dias d join retos r on r.id = d.reto_id where r.slug = 'eligiendote') = 1, 'Ana ve solo el día 1 de Eligiéndote (muestra)');
select pg_temp.ok((select count(*) from reto_dias d join retos r on r.id = d.reto_id where r.slug = 'dormir-mejor') = 7, 'Ana ve los 7 días del reto gratis');
insert into inscripciones (user_id, reto_id) select auth.uid(), id from retos where slug = 'dormir-mejor';
do $$ begin
  begin insert into inscripciones (user_id, reto_id) select auth.uid(), id from retos where slug = 'eligiendote';
    raise exception 'FALLA: Ana se inscribió en un reto Plus';
  exception when insufficient_privilege then raise notice 'ok  Ana no puede inscribirse en un reto Plus'; end;
end $$;
insert into progreso_dias (inscripcion_id, user_id, dia, respuestas, completado)
  select i.id, auth.uid(), 1, '{"reflexion":"respuesta íntima"}', now() from inscripciones i where i.user_id = auth.uid();
reset role;

-- 4. Bea no ve nada de Ana
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.ok((select count(*) from diario) = 0, 'Bea no ve el diario de Ana');
select pg_temp.ok((select count(*) from checkins) = 0, 'Bea no ve emociones de Ana');
select pg_temp.ok((select count(*) from sueno) = 0, 'Bea no ve el sueño de Ana');
select pg_temp.ok((select count(*) from habitos) = 0, 'Bea no ve hábitos de Ana');
select pg_temp.ok((select count(*) from perfil_bienestar) = 0, 'Bea no ve el perfil de Ana');
select pg_temp.ok((select count(*) from progreso_dias) = 0, 'Bea no ve respuestas de retos de Ana');
select pg_temp.ok((select count(*) from inscripciones) = 0, 'Bea no ve inscripciones de Ana');
select pg_temp.ok((select count(*) from perfiles) = 1, 'Bea solo ve su propio perfil');
do $$ begin
  begin insert into habito_registros (habito_id, user_id, fecha) select id, auth.uid(), current_date from habitos h where h.user_id = '00000000-0000-0000-0000-00000000000a';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select pg_temp.ok((select count(*) from habito_registros where user_id = '00000000-0000-0000-0000-00000000000b') = 0, 'Bea no puede registrar en hábitos ajenos');
-- Bea tampoco puede borrar el diario de Ana
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
delete from diario;
reset role;
select pg_temp.ok((select count(*) from diario) = 1, 'Bea no puede borrar el diario de Ana');

-- 5. El Dr. Adam (admin) NO lee lo íntimo, pero sí gestiona y ve agregados
select pg_temp.como('00000000-0000-0000-0000-0000000000ad');
select pg_temp.ok((select count(*) from diario) = 0, 'Admin NO lee diarios');
select pg_temp.ok((select count(*) from checkins) = 0, 'Admin NO lee emociones');
select pg_temp.ok((select count(*) from perfil_bienestar) = 0, 'Admin NO lee respuestas de bienvenida');
select pg_temp.ok((select count(*) from progreso_dias) = 0, 'Admin NO lee respuestas de retos');
select pg_temp.ok((select count(*) from sueno) = 0, 'Admin NO lee el sueño');
select pg_temp.ok((metricas_resumen()->>'registradas')::int >= 2, 'Admin ve métricas agregadas');
select pg_temp.ok((select count(*) from admin_usuarias()) >= 4, 'Admin ve la lista de cuentas');
select pg_temp.ok((select count(*) from reto_dias d join retos r on r.id = d.reto_id where r.slug = 'eligiendote') = 28, 'Admin ve los 28 días de Eligiéndote');
update retos set subtitulo = '28 días' where slug = 'eligiendote';
update perfiles set estado = 'activa' where id = '00000000-0000-0000-0000-00000000000c';  -- activar clienta 1:1, como en su panel
insert into accesos_manuales (user_id, nivel, motivo) values ('00000000-0000-0000-0000-00000000000a', 'plus', 'prueba');
reset role;
select pg_temp.ok((select count(*) from auditoria where tabla = 'retos' and accion = 'UPDATE') = 1, 'Los cambios del panel quedan auditados');

-- 6. Ana con acceso Plus concedido
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.ok(nivel_acceso() = 'plus', 'Ana pasa a Plus');
select pg_temp.ok((select count(*) from reto_dias d join retos r on r.id = d.reto_id where r.slug = 'eligiendote') = 28, 'Ana ve ahora los 28 días');
-- Plan único: Plus incluye también los retos de pago (antes solo en Premium)
select pg_temp.ok((select count(*) from reto_dias d join retos r on r.id = d.reto_id where r.slug = 'despues-ruptura') = 14, 'Plus incluye los retos de pago');
reset role;
select pg_temp.como('00000000-0000-0000-0000-00000000000b');
select pg_temp.ok((select count(*) from reto_dias d join retos r on r.id = d.reto_id where r.slug = 'despues-ruptura') = 1, 'Reto de pago: sin plan ni compra, solo la muestra');
reset role;
insert into compras (user_id, tipo, producto, pago_ext) select '00000000-0000-0000-0000-00000000000a', 'reto', id::text, 'cs_test' from retos where slug = 'despues-ruptura';
select pg_temp.como('00000000-0000-0000-0000-00000000000a');
select pg_temp.ok((select count(*) from reto_dias d join retos r on r.id = d.reto_id where r.slug = 'despues-ruptura') = 14, 'Reto de pago: acceso tras la compra');
reset role;

-- 7. Carla (1:1 activa) tiene Premium; su espacio 1:1 sigue funcionando igual
select pg_temp.como('00000000-0000-0000-0000-00000000000c');
select pg_temp.ok(nivel_acceso() = 'premium', 'Clienta 1:1 activa tiene Premium');
reset role;

-- 8. Sin sesión: fichas públicas de retos, nada más
set local role anon;
select set_config('request.jwt.claims', '', true); select set_config('request.jwt.claim.sub', '', true);
select pg_temp.ok((select count(*) from retos) = 15, 'Sin sesión se ven las fichas de los 15 retos (páginas públicas)');
select pg_temp.ok((select count(*) from reto_dias) = 0, 'Sin sesión no se ve ningún día');
select pg_temp.ok((select count(*) from contenidos) = 0, 'Sin sesión no se ven contenidos');
select pg_temp.ok((select count(*) from perfiles) = 0, 'Sin sesión no se ven perfiles');
reset role;

-- 9. Borrar la cuenta borra todo lo suyo
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.ok((select count(*) from diario where user_id='00000000-0000-0000-0000-00000000000a') + (select count(*) from checkins where user_id='00000000-0000-0000-0000-00000000000a') + (select count(*) from habitos where user_id='00000000-0000-0000-0000-00000000000a') + (select count(*) from progreso_dias where user_id='00000000-0000-0000-0000-00000000000a') + (select count(*) from perfil_bienestar where user_id='00000000-0000-0000-0000-00000000000a') = 0, 'Eliminar cuenta borra sus datos íntimos');
rollback;
