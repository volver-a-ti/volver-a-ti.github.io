-- Prueba de privacidad de la actualización 020 (AREVALO GROUP, el centro de mando del Dr. Adam).
-- Se ejecuta después de privacidad_019.sql con pruebas/privacidad.sh.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;
\set ana '''cccccccc-0000-0000-0000-00000000000a'''
\set adam '''aaaaaaaa-0000-0000-0000-000000000001'''
set role authenticated;

-- ===== El Dr. Adam ve sus cinco marcas y escribe en ellas =====
select t.como(:adam);
select t.ok((select count(*) from grupo_marcas) = 5, 'el Dr. Adam ve sus cinco marcas');
insert into grupo_contenido (marca, plataforma, titulo, tambien_en) values ('dr-adam', 'Instagram', 'Reel: volver a escucharte', '{volver-a-ti,mind}');
insert into grupo_tareas (marca, titulo) values ('media', 'Registrar el dominio de Arevalo Media');
insert into grupo_tareas (titulo) values ('Reunión de presidencia');
insert into grupo_cuentas (marca, plataforma, usuario) values ('experience', 'Instagram', '@arevaloexperience');
insert into grupo_metas (marca, titulo, fecha) values ('mind', 'Lanzar el primer programa', '2027-03-01');
select t.ok((select count(*) from grupo_contenido) = 1 and (select count(*) from grupo_tareas) = 2, 'el Dr. Adam guarda contenido y tareas');

-- ===== Ana (una clienta) no ve ni toca nada del grupo =====
select t.como(:ana);
select t.ok((select count(*) from grupo_marcas) + (select count(*) from grupo_contenido) + (select count(*) from grupo_tareas) + (select count(*) from grupo_cuentas) + (select count(*) from grupo_metas) = 0, 'Ana no ve nada de AREVALO GROUP');
update grupo_marcas set nombre = 'x';
delete from grupo_contenido;
do $$ begin
  begin insert into grupo_tareas (titulo) values ('intrusa'); raise exception 'Ana pudo escribir';
  exception when insufficient_privilege then null; end;
end $$;

-- ===== Sin sesión =====
reset role; set role anon; select t.como(null);
select t.ok((select count(*) from grupo_marcas) = 0, 'sin sesión no se ve nada del grupo');
reset role;
select t.ok((select nombre from grupo_marcas where id = 'dr-adam') = 'Dr. Adam Arévalo' and (select count(*) from grupo_contenido) = 1 and (select count(*) from grupo_tareas) = 2, 'nadie más pudo cambiar ni borrar nada');
\echo 'PRIVACIDAD 020: todas las comprobaciones pasaron'
