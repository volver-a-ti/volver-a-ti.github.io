-- 020 (2026-12-15): AREVALO GROUP, el centro de mando del Dr. Adam Arévalo (app.dradamarevalo.com/grupo).
-- Todas sus marcas en un solo lugar: contenido por plataforma, cuentas, tareas y lanzamientos.
-- Solo AÑADE tablas nuevas; no toca nada de Volver a Ti. Solo el Dr. Adam (tabla admins) puede verlas.
-- Se puede ejecutar más de una vez sin duplicar nada. Para deshacerla: migraciones/020_deshacer.sql

-- ===== 1. Las marcas de la familia =====
create table if not exists grupo_marcas (
  id text primary key,                                   -- nombre corto: dr-adam, volver-a-ti, media, mind, experience
  nombre text not null,
  lema text not null default '',
  descripcion text not null default '',
  color text not null default '#C9A86A',
  estado text not null default 'activa' check (estado in ('activa','lanzamiento','idea')),
  enlace text not null default '',
  orden int not null default 0,
  creado timestamptz not null default now());
insert into grupo_marcas (id, nombre, lema, descripcion, color, estado, enlace, orden) values
  ('dr-adam',     'Dr. Adam Arévalo',    'La marca personal · Premium',            'Mi voz, mi presencia y mi autoridad. Todo lo demás nace de aquí.', '#C9A86A', 'activa',      '', 1),
  ('volver-a-ti', 'Método Volver a Ti',  'Acompañamientos 1:1',                    'El proceso personal con cada mujer.',                               '#9E2238', 'activa',      '/', 2),
  ('media',       'Arevalo Media',       'Agencia de publicidad',                  'Marcas que comunican con verdad.',                                  '#C0703F', 'lanzamiento', '', 3),
  ('mind',        'Arevalo Mind',        'Programas para personas y empresarios',  'Programas que transforman a personas y equipos.',                   '#8F8A6A', 'lanzamiento', '', 4),
  ('experience',  'Arevalo Experience',  'Organización de eventos',                'Experiencias que se viven y se recuerdan.',                         '#B5707A', 'lanzamiento', '', 5)
on conflict (id) do nothing;

-- ===== 2. Las cuentas de cada marca (Instagram, TikTok, YouTube…) =====
create table if not exists grupo_cuentas (
  id uuid primary key default gen_random_uuid(),
  marca text not null references grupo_marcas on delete cascade,
  plataforma text not null,
  usuario text not null default '',
  enlace text not null default '',
  objetivo text not null default '',                     -- p. ej. «3 reels por semana»
  creado timestamptz not null default now());

-- ===== 3. El contenido: de la idea a publicado, por marca y plataforma =====
create table if not exists grupo_contenido (
  id uuid primary key default gen_random_uuid(),
  marca text not null references grupo_marcas on delete cascade,
  plataforma text not null default '',
  formato text not null default '',
  titulo text not null,
  guion text not null default '',
  estado text not null default 'idea' check (estado in ('idea','guion','grabar','editar','programado','publicado')),
  fecha date,
  enlace text not null default '',
  tambien_en text[] not null default '{}',               -- otras marcas a las que esta pieza también alimenta
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now());
create index if not exists grupo_contenido_fecha on grupo_contenido (fecha);

-- ===== 4. Tareas (de una marca o del grupo entero) =====
create table if not exists grupo_tareas (
  id uuid primary key default gen_random_uuid(),
  marca text references grupo_marcas on delete cascade,  -- vacío = AREVALO GROUP
  titulo text not null,
  nota text not null default '',
  fecha date,
  prioridad text not null default 'normal' check (prioridad in ('alta','normal')),
  hecha timestamptz,
  creado timestamptz not null default now());

-- ===== 5. Lanzamientos y metas =====
create table if not exists grupo_metas (
  id uuid primary key default gen_random_uuid(),
  marca text references grupo_marcas on delete cascade,
  titulo text not null,
  nota text not null default '',
  fecha date,
  lograda timestamptz,
  creado timestamptz not null default now());

-- ===== 6. Solo el Dr. Adam =====
do $$ declare t text; begin
  foreach t in array array['grupo_marcas','grupo_cuentas','grupo_contenido','grupo_tareas','grupo_metas'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists adm on %I', t);
    execute format('create policy adm on %I for all using (es_admin()) with check (es_admin())', t);
  end loop;
end $$;
