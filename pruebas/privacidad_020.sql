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
-- La página /info: cualquiera ve el nombre de la marca y deja sus datos, pero no puede leer nada
select t.ok((select nombre from marca_publica('media')) = 'Arevalo Media', 'la página pública ve el nombre de la marca');
select pedir_informacion('media', (select null::uuid), 'Instagram', 'Laura Pérez', '+57 300 123 4567', '', 'Publicidad para mi marca', 'Quiero lanzar mi tienda');
select pedir_informacion('media', null, 'Instagram', 'Laura Pérez', '+57 300 123 4567', '', 'Publicidad para mi marca', 'otra vez');
select pedir_informacion('mind', null, 'bio', 'Carlos', '', 'carlos@empresa.test', 'Programa para mi empresa', '');
select t.ok((select count(*) from grupo_contactos) = 0, 'sin sesión no se pueden leer los interesados');
do $$ begin
  begin perform pedir_informacion('media', null, '', 'X', '', '', '', ''); raise exception 'aceptó datos vacíos';
  exception when raise_exception then if sqlerrm = 'aceptó datos vacíos' then raise; end if; end;
  begin perform pedir_informacion('no-existe', null, '', 'Laura', '3001234567', '', '', ''); raise exception 'aceptó una marca inventada';
  exception when raise_exception then if sqlerrm = 'aceptó una marca inventada' then raise; end if; end;
  begin insert into grupo_contactos (marca, nombre) values ('media', 'directo'); raise exception 'pudo escribir directo';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select t.ok((select count(*) from grupo_contactos) = 2, 'llegan dos interesados y la repetición de Laura no se duplica');
select t.ok((select telefono from grupo_contactos where nombre = 'Laura Pérez') = '+573001234567', 'el teléfono se guarda limpio, listo para WhatsApp');
set role authenticated; select t.como(:ana);
select t.ok((select count(*) from grupo_contactos) = 0, 'Ana no ve a los interesados');
select t.como(:adam);
select t.ok((select count(*) from grupo_contactos) = 2, 'el Dr. Adam ve a sus interesados');
update grupo_contactos set estado = 'contactado' where nombre = 'Carlos';
select t.ok((select estado from grupo_contactos where nombre = 'Carlos') = 'contactado', 'el Dr. Adam marca a quién ya contactó');
reset role;
select t.ok((select nombre from grupo_marcas where id = 'dr-adam') = 'Dr. Adam Arévalo' and (select count(*) from grupo_contenido) = 1 and (select count(*) from grupo_tareas) = 2, 'nadie más pudo cambiar ni borrar nada');
\echo 'PRIVACIDAD 020: todas las comprobaciones pasaron'
