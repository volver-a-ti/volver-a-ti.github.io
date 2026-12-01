-- 017 (2026-12-01): «Hoy», «Mi proceso», «Mensajes» y citas con zona horaria.
-- Solo AÑADE columnas, tablas, reglas y funciones. No borra ni cambia nada de lo que ya existe.
-- La app actual sigue funcionando igual con esta actualización ejecutada.
-- Se puede ejecutar más de una vez sin duplicar nada.
-- Para deshacerla: migraciones/017_deshacer.sql

-- ===== Acuerdos (seguimientos): qué trabajamos y qué quiero retomar =====
alter table seguimientos add column if not exists trabajamos text not null default '';
alter table seguimientos add column if not exists retomar text not null default '';
alter table seguimientos add column if not exists editado timestamptz;

-- ===== Prácticas: para qué se eligió, en qué situación probarla y adaptación =====
alter table practicas add column if not exists para_que text not null default '';
alter table practicas add column if not exists cuando text not null default '';
alter table practicas add column if not exists adapta_de uuid references practicas on delete set null;

-- ===== Citas: zona horaria con la que el Dr. Adam la registró (la fecha ya se guarda con zona) =====
alter table sesiones add column if not exists zona text not null default '';

-- ===== Duración de lo que el Dr. Adam envía (p. ej. un audio de 6 min) =====
alter table recursos add column if not exists duracion text not null default '';

-- ===== Diario: título opcional de cada nota =====
alter table notas add column if not exists titulo text not null default '';

-- ===== Nota personal de bienvenida (la escribe solo el Dr. Adam) =====
alter table perfiles add column if not exists nota_bienvenida text not null default '';
create or replace function proteger_nota_bienvenida() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then new.nota_bienvenida := old.nota_bienvenida; end if;
  return new;
end $$;
drop trigger if exists proteger_nota_bienvenida on perfiles;
create trigger proteger_nota_bienvenida before update on perfiles for each row execute function proteger_nota_bienvenida();

-- ===== Ajustes: cómo avisa el Dr. Adam cuando abre un espacio (vacío/false = no se promete nada) =====
alter table ajustes add column if not exists plazo_activacion text not null default '';
alter table ajustes add column if not exists aviso_whatsapp boolean not null default false;

-- ===== Avisos: separar el recordatorio diario de los avisos por contenido nuevo =====
alter table push_subs add column if not exists recordatorio boolean not null default true;
alter table push_subs add column if not exists novedades boolean not null default true;

-- ===== Mensajes: conversación privada entre cada persona y el Dr. Adam =====
-- El id lo genera la app antes de enviar: si se pulsa dos veces o falla la conexión, no se duplica.
create table if not exists mensajes (
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  de text not null check (de in ('ella','adam')),
  texto text not null default '' check (char_length(texto) <= 4000),
  audio text not null default '',
  audio_seg int check (audio_seg is null or audio_seg between 0 and 600),
  leido boolean not null default false,
  origen text not null default '',
  creado timestamptz not null default now());
create index if not exists mensajes_clienta on mensajes (clienta_id, creado);
alter table mensajes enable row level security;
drop policy if exists sel on mensajes; drop policy if exists ins on mensajes; drop policy if exists upd on mensajes; drop policy if exists del on mensajes;
create policy sel on mensajes for select using (clienta_id = auth.uid() or es_admin());
-- Ella solo escribe como ella, en su propia conversación, y sus audios solo pueden estar en su carpeta /voz
create policy ins on mensajes for insert with check (
  (clienta_id = auth.uid() and de = 'ella' and leido = false and origen = ''
     and (audio = '' or audio like auth.uid()::text || '/voz/%'))
  or (es_admin() and de = 'adam'));
create policy upd on mensajes for update using (es_admin()) with check (es_admin());
create policy del on mensajes for delete using (es_admin());
-- Ella marca como leídos los mensajes que el Dr. Adam le envió (solo eso)
create or replace function marcar_mensajes_leidos() returns void language sql security definer set search_path = public as $$
  update mensajes set leido = true where clienta_id = auth.uid() and de = 'adam' and not leido; $$;

-- Lo que se envió con «Necesito hablar» pasa a verse en Mensajes (la tabla emergencias no se toca)
insert into mensajes (clienta_id, de, texto, leido, origen, creado)
select e.clienta_id, 'ella', coalesce(nullif(btrim(e.mensaje), ''), 'Quiero hablar contigo.'), e.atendida, 'necesito_hablar:' || e.id, e.creado
from emergencias e
where not exists (select 1 from mensajes m where m.origen = 'necesito_hablar:' || e.id);

-- ===== Respuestas a una práctica: «La hice», «Quiero adaptarla», «Quiero hablar de esto» =====
create table if not exists respuestas_practica (
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  practica_id uuid not null references practicas on delete cascade,
  tipo text not null check (tipo in ('hecha','adaptar','hablar')),
  texto text not null default '' check (char_length(texto) <= 2000),
  atendida boolean not null default false,
  creado timestamptz not null default now());
create index if not exists respuestas_practica_clienta on respuestas_practica (clienta_id, creado desc);
alter table respuestas_practica enable row level security;
drop policy if exists sel on respuestas_practica; drop policy if exists ins on respuestas_practica; drop policy if exists upd on respuestas_practica; drop policy if exists del on respuestas_practica;
create policy sel on respuestas_practica for select using (clienta_id = auth.uid() or es_admin());
create policy ins on respuestas_practica for insert with check (
  (clienta_id = auth.uid() and atendida = false and exists (select 1 from practicas p where p.id = practica_id and p.clienta_id = auth.uid()))
  or es_admin());
create policy upd on respuestas_practica for update using (es_admin()) with check (es_admin());
create policy del on respuestas_practica for delete using (es_admin());

-- ===== «Para ti esta semana»: material que el Dr. Adam elige para una persona =====
create table if not exists recomendaciones (
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  material_id uuid not null references materiales on delete cascade,
  practica_id uuid references practicas on delete set null,
  seguimiento_id uuid references seguimientos on delete set null,
  nota text not null default '',
  activa boolean not null default true,
  creado timestamptz not null default now());
create index if not exists recomendaciones_clienta on recomendaciones (clienta_id, creado desc);
alter table recomendaciones enable row level security;
drop policy if exists sel on recomendaciones; drop policy if exists adm on recomendaciones;
create policy sel on recomendaciones for select using (clienta_id = auth.uid() or es_admin());
create policy adm on recomendaciones for all using (es_admin()) with check (es_admin());
-- Ella puede leer (y abrir el archivo de) un material que le recomendaron, aunque no sea público
drop policy if exists rec on materiales;
create policy rec on materiales for select using (exists (select 1 from recomendaciones r where r.material_id = materiales.id and r.clienta_id = auth.uid()));
drop policy if exists r_rec on storage.objects;
create policy r_rec on storage.objects for select using (bucket_id = 'recursos' and (storage.foldername(objects.name))[1] = 'biblioteca'
  and exists (select 1 from public.materiales m join public.recomendaciones r on r.material_id = m.id where m.archivo = objects.name and r.clienta_id = auth.uid()));

-- ===== Llave de cada persona para cifrar sus borradores en su dispositivo =====
-- Solo la propia persona la puede leer (tampoco el Dr. Adam). Sin sesión, un borrador guardado no se puede leer.
create table if not exists llaves (
  clienta_id uuid primary key references perfiles on delete cascade,
  llave text not null default encode(gen_random_bytes(32), 'base64'),
  creado timestamptz not null default now());
alter table llaves enable row level security;
drop policy if exists sel on llaves;
create policy sel on llaves for select using (clienta_id = auth.uid());
create or replace function mi_llave() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare k text;
begin
  if auth.uid() is null then raise exception 'sin sesión'; end if;
  insert into llaves (clienta_id) values (auth.uid()) on conflict (clienta_id) do nothing;
  select llave into k from llaves where clienta_id = auth.uid();
  return k;
end $$;
revoke execute on function mi_llave() from anon;

-- ===== Archivos: el Dr. Adam puede escuchar los audios que ella le envía por Mensajes =====
-- (igual que en 010, añadiendo los audios de Mensajes; los audios del Diario siguen igual)
drop policy if exists r_sel on storage.objects;
create policy r_sel on storage.objects for select using (bucket_id = 'recursos' and (
  (storage.foldername(objects.name))[1] = auth.uid()::text
  or (es_admin() and ((storage.foldername(objects.name))[2] is distinct from 'voz'
      or exists (select 1 from public.notas n where n.audio = objects.name and n.compartida)
      or exists (select 1 from public.mensajes m where m.audio = objects.name)))));
-- FIN (si copiaste bien, esta es la última línea)
