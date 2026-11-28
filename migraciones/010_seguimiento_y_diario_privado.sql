-- 010 (2026-11-28): seguimiento tras cada sesión («Lo que acordamos»), diario privado por defecto,
-- audios visibles solo cuando ella los envía, y plazo de respuesta de «Necesito hablar».
-- Se puede ejecutar más de una vez sin duplicar nada. No cambia la visibilidad de las notas que ya existen.

-- Diario: a partir de ahora una nota nueva es «Solo para mí» salvo que ella elija compartirla
alter table notas alter column compartida set default false;

-- «Necesito hablar»: horario o plazo de respuesta que el Dr. Adam escribe (vacío = no se muestra ninguno)
alter table ajustes add column if not exists plazo_respuesta text default '';

-- Prácticas con duración estimada y un recurso adjunto (audio, PDF, vídeo…)
alter table practicas add column if not exists duracion text default '';
alter table practicas add column if not exists recurso_id uuid references recursos on delete set null;
-- Biblioteca: duración de cada material (p. ej. «8 min»)
alter table materiales add column if not exists duracion text default '';
-- Plantillas de tema: acuerdo y nota modelo
alter table biblioteca add column if not exists acuerdo text default '';
alter table biblioteca add column if not exists nota text default '';

-- Un registro por sesión: alimenta la tarjeta de Inicio y el historial de la Ruta
create table if not exists seguimientos (
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  tipo text not null default 'seguimiento' check (tipo in ('seguimiento','cierre')),
  sesion_id uuid references sesiones on delete set null,
  proxima_id uuid references sesiones on delete set null,
  tema text not null default '',
  acuerdo text not null default '',
  nota text not null default '',
  practica_id uuid references practicas on delete set null,
  recurso_id uuid references recursos on delete set null,
  publicado timestamptz not null default now(),
  creado timestamptz not null default now());
create unique index if not exists seguimientos_una_por_sesion on seguimientos (sesion_id) where sesion_id is not null;
create index if not exists seguimientos_clienta on seguimientos (clienta_id, publicado desc);
alter table seguimientos enable row level security;
drop policy if exists sel on seguimientos; drop policy if exists adm on seguimientos;
create policy sel on seguimientos for select using (clienta_id = auth.uid() or es_admin());
create policy adm on seguimientos for all using (es_admin()) with check (es_admin());

-- Archivos: el Dr. Adam sigue subiendo, copiando y borrando lo que envía, pero los audios
-- que ella graba (carpeta /voz) solo los puede abrir si están en una nota que ella compartió.
drop policy if exists r_sel on storage.objects; drop policy if exists r_adm on storage.objects;
drop policy if exists r_adm_ins on storage.objects; drop policy if exists r_adm_upd on storage.objects; drop policy if exists r_adm_del on storage.objects;
create policy r_sel on storage.objects for select using (bucket_id = 'recursos' and (
  (storage.foldername(objects.name))[1] = auth.uid()::text
  or (es_admin() and ((storage.foldername(objects.name))[2] is distinct from 'voz'
      or exists (select 1 from public.notas n where n.audio = objects.name and n.compartida)))));
create policy r_adm_ins on storage.objects for insert with check (bucket_id = 'recursos' and es_admin());
create policy r_adm_upd on storage.objects for update using (bucket_id = 'recursos' and es_admin()) with check (bucket_id = 'recursos' and es_admin());
create policy r_adm_del on storage.objects for delete using (bucket_id = 'recursos' and es_admin());
-- Ella puede borrar sus propios audios
drop policy if exists r_voz_del on storage.objects;
create policy r_voz_del on storage.objects for delete
  using (bucket_id = 'recursos' and (storage.foldername(objects.name))[1] = auth.uid()::text and (storage.foldername(objects.name))[2] = 'voz');

-- Al registrarse, guarda también el WhatsApp que ella escribió (aunque tenga que confirmar el correo antes)
create or replace function crear_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (id, nombre, email, telefono)
  values (new.id, coalesce(new.raw_user_meta_data->>'nombre',''), new.email,
          nullif(regexp_replace(coalesce(new.raw_user_meta_data->>'telefono',''), '[^0-9]', '', 'g'), ''))
  on conflict (id) do nothing;
  return new;
end $$;

-- Ella no puede escribirse una «respuesta del Dr. Adam» en sus propias notas
create or replace function proteger_respuesta_nota() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then new.respuesta := old.respuesta; new.respuesta_fecha := old.respuesta_fecha; end if;
  return new;
end $$;
drop trigger if exists proteger_respuesta_nota on notas;
create trigger proteger_respuesta_nota before update on notas for each row execute function proteger_respuesta_nota();

-- Eliminar a una persona desde el panel (solo el Dr. Adam; nunca una cuenta de administración).
-- Borra su cuenta y, en cascada, todo lo suyo (perfil, notas, prácticas, sesiones, envíos…).
-- Sus archivos los borra antes la app con la API de Storage.
create or replace function admin_eliminar_persona(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'no permitido'; end if;
  if uid = auth.uid() or exists (select 1 from admins where user_id = uid) then raise exception 'no se puede eliminar una cuenta de administración'; end if;
  delete from auth.users where id = uid;
end $$;
revoke execute on function admin_eliminar_persona(uuid) from anon;

-- Plantillas de inicio (el Dr. Adam puede editarlas o borrarlas en «Biblioteca»)
insert into biblioteca (titulo, descripcion, acuerdo, nota, practicas)
select v.titulo, v.descripcion, v.acuerdo, v.nota, v.practicas::jsonb from (values
('Límites',
 'Un límite no es un muro: es la forma de cuidar lo que te importa sin dejar de cuidarte a ti.',
 'Esta semana vas a decir un «no» pequeño, sin justificarte, y vas a observar qué sientes después.',
 'Te propongo este ejercicio porque en la sesión vimos cuánto te cuesta ponerte en primer lugar. Empezar por algo pequeño te permitirá comprobar que tus vínculos resisten un «no».',
 '[{"tipo":"tarea","titulo":"Un «no» pequeño","duracion":"5 min al día","descripcion":"Elige una situación sencilla en la que normalmente dirías que sí sin pensarlo. Responde con calma: «Ahora no puedo». No des explicaciones. Después, anota en tu diario qué sentiste: incomodidad, alivio o ambas."}]'),
('Ruptura',
 'Después de una ruptura no se trata de olvidar rápido, sino de darle un lugar a lo que sientes.',
 'Cada noche vas a escribir tres líneas sobre lo que sentiste ese día, sin juzgarlo.',
 'Te pido esto porque necesitas un espacio diario donde lo que sientes pueda salir sin que tengas que explicarlo a nadie.',
 '[{"tipo":"tarea","titulo":"Tres líneas antes de dormir","duracion":"5 min","descripcion":"Antes de dormir, escribe tres líneas: qué sentiste hoy, en qué momento lo notaste más y qué necesitabas en ese momento. No lo releas hasta el final de la semana."}]'),
('Culpa',
 'Mucha de la culpa que cargas no nace en ti: la aprendiste. Podemos empezar a distinguirla.',
 'Cada vez que aparezca la culpa, te detienes y te preguntas de quién es esa voz.',
 'Te propongo este ejercicio porque en la sesión apareció una culpa que no te corresponde. Ponerle nombre es el primer paso para dejar de obedecerla.',
 '[{"tipo":"tarea","titulo":"¿De quién es esta voz?","duracion":"3 min","descripcion":"Cuando sientas culpa, anota en una línea qué la provocó y responde: ¿de quién es esta voz?, ¿le diría esto a alguien que quiero?, ¿qué necesito yo ahora?"}]'),
('Autoestima',
 'La forma en que te hablas también se aprende. Vamos a entrenar una mirada más justa hacia ti.',
 'Cada día vas a anotar una cosa que hiciste bien y que nadie vio.',
 'Te propongo este ejercicio porque tiendes a ver con claridad lo que te falta y a pasar por alto lo que ya logras.',
 '[{"tipo":"tarea","titulo":"Lo que nadie vio","duracion":"3 min al día","descripcion":"Al final del día, escribe una cosa que hiciste bien, aunque te parezca pequeña. Léela en voz alta antes de cerrar el diario."}]')
) as v(titulo, descripcion, acuerdo, nota, practicas)
where not exists (select 1 from biblioteca b where b.titulo = v.titulo);
-- FIN (si copiaste bien, esta es la última línea)
