-- 020 (2026-12-15): AREVALO GROUP, el centro de mando del Dr. Adam Arévalo (app.dradamarevalo.com/grupo).
-- Todas sus marcas en un solo lugar: contenido por plataforma, cuentas, tareas y lanzamientos.
-- Y del contenido a su panel: cada reel o post lleva a una página para pedir información
-- (app.dradamarevalo.com/info) y esas personas le llegan como «Interesados».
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

-- ===== 6. Personas que piden información desde un reel, un post o la bio =====
create table if not exists grupo_contactos (
  id uuid primary key default gen_random_uuid(),
  marca text not null references grupo_marcas on delete cascade,
  contenido_id uuid references grupo_contenido on delete set null,   -- la pieza de la que vino (si vino de una)
  origen text not null default '',                                     -- p. ej. Instagram, bio, TikTok
  nombre text not null,
  telefono text not null default '',
  email text not null default '',
  interes text not null default '',
  mensaje text not null default '',
  estado text not null default 'nuevo' check (estado in ('nuevo','contactado','cliente','descartado')),
  nota text not null default '',
  creado timestamptz not null default now());
create index if not exists grupo_contactos_creado on grupo_contactos (creado desc);

-- ===== 7. Solo el Dr. Adam =====
do $$ declare t text; begin
  foreach t in array array['grupo_marcas','grupo_cuentas','grupo_contenido','grupo_tareas','grupo_metas','grupo_contactos'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists adm on %I', t);
    execute format('create policy adm on %I for all using (es_admin()) with check (es_admin())', t);
  end loop;
end $$;

-- ===== 8. La página pública /info =====
-- Cualquiera (sin cuenta) puede ver el nombre y lema de una marca y dejar sus datos, nada más.
-- Nadie más que el Dr. Adam puede leer lo que se deja.
create or replace function marca_publica(m text) returns table (id text, nombre text, lema text, descripcion text, color text)
language sql stable security definer set search_path = public as $$
  select id, nombre, lema, descripcion, color from grupo_marcas where grupo_marcas.id = m;
$$;
create or replace function pedir_informacion(m text, c uuid, o text, n text, t text, e text, i text, msg text) returns void
language plpgsql security definer set search_path = public as $$
declare tel text := regexp_replace(coalesce(t, ''), '[^0-9+]', '', 'g');
begin
  if not exists (select 1 from grupo_marcas where id = m) then raise exception 'marca desconocida'; end if;
  if length(trim(coalesce(n, ''))) < 2 or length(n) > 120 then raise exception 'falta el nombre'; end if;
  if length(tel) < 7 and coalesce(e, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'falta un teléfono o un correo'; end if;
  if length(coalesce(e, '')) > 200 or length(tel) > 20 or length(coalesce(i, '')) > 120 or length(coalesce(msg, '')) > 2000 or length(coalesce(o, '')) > 60 then raise exception 'texto demasiado largo'; end if;
  -- Sin repeticiones: la misma persona en la misma marca, una vez cada 10 minutos; y como mucho 60 por hora en total
  if exists (select 1 from grupo_contactos where marca = m and creado > now() - interval '10 minutes'
             and ((tel <> '' and telefono = tel) or (coalesce(e, '') <> '' and lower(email) = lower(e)))) then return; end if;
  if (select count(*) from grupo_contactos where creado > now() - interval '1 hour') >= 60 then raise exception 'demasiadas solicitudes'; end if;
  insert into grupo_contactos (marca, contenido_id, origen, nombre, telefono, email, interes, mensaje)
  values (m, (select id from grupo_contenido where id = c), coalesce(o, ''), trim(n), tel, lower(trim(coalesce(e, ''))), coalesce(i, ''), coalesce(msg, ''));
end $$;
grant execute on function marca_publica(text) to anon, authenticated;
grant execute on function pedir_informacion(text, uuid, text, text, text, text, text, text) to anon, authenticated;
