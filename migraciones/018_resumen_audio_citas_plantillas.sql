-- 018 (2026-12-01): resumen del mes, audio de bienvenida de cada tema, aviso el día antes de la cita
-- y plantillas de prácticas.
-- Solo AÑADE columnas, tablas, reglas y funciones. No borra ni cambia nada de lo que ya existe.
-- La app actual sigue funcionando igual con esta actualización ejecutada.
-- Se puede ejecutar más de una vez sin duplicar nada.
-- Para deshacerla: migraciones/018_deshacer.sql

-- ===== 1. Resumen del mes: un texto del Dr. Adam sobre lo que ella recorrió ese mes =====
-- Ella solo lo ve cuando el Dr. Adam lo publica. Mientras es borrador, solo lo ve él.
create table if not exists resumenes (
  id uuid primary key default gen_random_uuid(),
  clienta_id uuid not null references perfiles on delete cascade,
  mes date not null check (extract(day from mes) = 1),
  texto text not null default '' check (char_length(texto) <= 6000),
  publicado timestamptz,
  visto timestamptz,
  editado timestamptz,
  creado timestamptz not null default now(),
  unique (clienta_id, mes));
alter table resumenes enable row level security;
drop policy if exists sel on resumenes; drop policy if exists adm on resumenes;
create policy sel on resumenes for select using ((clienta_id = auth.uid() and publicado is not null) or es_admin());
create policy adm on resumenes for all using (es_admin()) with check (es_admin());
-- Ella marca que ya lo leyó (solo eso)
create or replace function resumen_visto(rid uuid) returns void language sql security definer set search_path = public as $$
  update resumenes set visto = now() where id = rid and clienta_id = auth.uid() and publicado is not null and visto is null; $$;

-- ===== 2. Audio de bienvenida de cada tema (lo escucha primero al abrirse el tema) =====
alter table temas add column if not exists audio text not null default '';
alter table temas add column if not exists audio_seg int check (audio_seg is null or audio_seg between 0 and 1800);
alter table temas add column if not exists escuchado timestamptz;
-- Ella marca que ya lo escuchó (solo eso)
create or replace function tema_escuchado(tid uuid) returns void language sql security definer set search_path = public as $$
  update temas set escuchado = now() where id = tid and clienta_id = auth.uid() and escuchado is null; $$;
-- Las plantillas de tema también pueden llevar su audio (se copia a cada persona al asignarlo)
alter table biblioteca add column if not exists audio text not null default '';
alter table biblioteca add column if not exists audio_seg int;

-- ===== 3. Aviso discreto el día antes de cada cita (cada persona lo puede apagar) =====
alter table push_subs add column if not exists citas boolean not null default true;

-- ===== 4. Plantillas: las más usadas primero =====
alter table biblioteca add column if not exists usos int not null default 0;
alter table biblioteca add column if not exists usado timestamptz;
create table if not exists plantillas_practica (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'tarea' check (tipo in ('respiracion','meditacion','manana','tarea')),
  titulo text not null,
  para_que text not null default '',
  descripcion text not null default '',
  duracion text not null default '',
  cuando text not null default '',
  url text not null default '',
  usos int not null default 0,
  usado timestamptz,
  creado timestamptz not null default now());
alter table plantillas_practica enable row level security;
drop policy if exists adm on plantillas_practica;
create policy adm on plantillas_practica for all using (es_admin()) with check (es_admin());
-- Punto de partida: las prácticas de las plantillas de tema que ya existen (una vez, sin duplicar)
insert into plantillas_practica (tipo, titulo, para_que, descripcion, duracion, cuando)
select distinct on (p->>'titulo') coalesce(nullif(p->>'tipo', ''), 'tarea'), p->>'titulo', coalesce(p->>'para_que', ''), coalesce(p->>'descripcion', ''), coalesce(p->>'duracion', ''), coalesce(p->>'cuando', '')
from biblioteca b, jsonb_array_elements(b.practicas) p
where coalesce(p->>'titulo', '') <> '' and (p->>'tipo') in ('respiracion','meditacion','manana','tarea')
  and not exists (select 1 from plantillas_practica x where x.titulo = p->>'titulo');
-- FIN (si copiaste bien, esta es la última línea)
