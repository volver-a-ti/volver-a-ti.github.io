-- 011 (2026-11-29): Plataforma Volver a Ti (app para todas las mujeres, no solo acompañamiento 1:1).
-- ADITIVA: no borra ni cambia datos existentes. Se puede ejecutar más de una vez.
-- Reutiliza: admins / es_admin(), perfiles (cuenta única), ajustes.texto_emergencia.
-- Regla de oro nueva: lo íntimo (diario, emociones, sueño, respuestas a retos, ciclo) solo lo ve ella.
--   Ni el equipo ni el Dr. Adam lo pueden leer desde la base de datos. El panel solo ve agregados.

create extension if not exists pgcrypto;

-- ===== 0. Convivencia con la app 1:1 =====
-- De dónde viene cada cuenta. Las de la app nueva no deben aparecer como «solicitudes pendientes»
-- del acompañamiento 1:1. Las cuentas existentes quedan como 'acompanamiento'.
alter table perfiles add column if not exists origen text not null default 'acompanamiento';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'perfiles_origen_chk') then
    alter table perfiles add constraint perfiles_origen_chk check (origen in ('acompanamiento','app'));
  end if;
end $$;

create or replace function crear_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (id, nombre, email, telefono, origen)
  values (new.id, coalesce(new.raw_user_meta_data->>'nombre',''), new.email,
          nullif(regexp_replace(coalesce(new.raw_user_meta_data->>'telefono',''), '[^0-9]', '', 'g'), ''),
          case when new.raw_user_meta_data->>'origen' = 'app' then 'app' else 'acompanamiento' end)
  on conflict (id) do nothing;
  return new;
end $$;

-- Ella no puede cambiarse el origen ni el estado a sí misma
create or replace function proteger_estado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then new.estado := old.estado; new.origen := old.origen; end if;
  return new;
end $$;

-- ===== 1. Equipo y roles =====
-- 'admins' sigue siendo el control total. 'equipo' añade roles limitados.
create table if not exists equipo (
  user_id uuid primary key references auth.users on delete cascade,
  rol text not null check (rol in ('editora','moderadora','soporte')),
  creado timestamptz not null default now());
alter table equipo enable row level security;

create or replace function tiene_rol(r text) returns boolean
language sql stable security definer set search_path = public as $$
  select es_admin() or exists (select 1 from equipo where user_id = auth.uid() and rol = r);
$$;
create or replace function es_editora() returns boolean
language sql stable security definer set search_path = public as $$ select tiene_rol('editora') $$;

drop policy if exists sel on equipo; drop policy if exists adm on equipo;
create policy sel on equipo for select using (user_id = auth.uid() or es_admin());
create policy adm on equipo for all using (es_admin()) with check (es_admin());

-- ===== 2. Registro de acciones administrativas (solo se añade, nunca se edita) =====
create table if not exists auditoria (
  id bigserial primary key,
  actor uuid,
  tabla text not null, accion text not null, fila text,
  creado timestamptz not null default now());
alter table auditoria enable row level security;
drop policy if exists sel on auditoria;
create policy sel on auditoria for select using (es_admin());

create or replace function auditar() returns trigger
language plpgsql security definer set search_path = public as $$
declare fila text;
begin
  fila := coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'id',
                   (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end)->>'user_id');
  insert into auditoria (actor, tabla, accion, fila) values (auth.uid(), tg_table_name, tg_op, fila);
  return null;
end $$;

-- ===== 3. Perfil de bienestar (bienvenida) =====
-- Todo opcional. Solo ella lo ve. Se puede editar y borrar.
create table if not exists perfil_bienestar (
  user_id uuid primary key references auth.users on delete cascade,
  edad int check (edad is null or edad between 16 and 110),
  objetivos text[] not null default '{}',
  estado_emocional text,
  descanso text,
  actividad text,
  alimentacion text,
  minutos_dia int check (minutos_dia is null or minutos_dia between 5 and 240),
  areas text[] not null default '{}',
  preferencias text[] not null default '{}',
  hora_manana time,
  hora_noche time,
  ciclo_activo boolean not null default false,       -- consentimiento explícito para el registro del ciclo
  plan_inicial jsonb,
  onboarding_completo timestamptz,
  consentimiento_privacidad timestamptz,
  tema text not null default 'sistema' check (tema in ('sistema','claro','oscuro')),
  actualizado timestamptz not null default now());
alter table perfil_bienestar enable row level security;
drop policy if exists propio on perfil_bienestar;
create policy propio on perfil_bienestar for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ===== 4. Membresías, accesos y pagos =====
create table if not exists planes (
  id text primary key check (id in ('gratis','plus','premium')),
  nombre text not null,
  descripcion text not null default '',
  precio_mensual_cents int,
  precio_anual_cents int,
  moneda text not null default 'usd',
  stripe_price_mensual text,
  stripe_price_anual text,
  beneficios text[] not null default '{}',
  activo boolean not null default true,
  orden int not null default 0);
alter table planes enable row level security;
drop policy if exists sel on planes; drop policy if exists adm on planes;
create policy sel on planes for select using (true);
create policy adm on planes for all using (es_admin()) with check (es_admin());

insert into planes (id, nombre, descripcion, precio_mensual_cents, precio_anual_cents, beneficios, orden) values
('gratis','Volver a Ti Gratis','Explora la app y descubre sus beneficios.', 0, 0,
  array['Registro emocional básico','Hábitos básicos','Contenidos diarios','Meditaciones seleccionadas','Recetas gratuitas','Retos introductorios'], 0),
('plus','Volver a Ti Plus','Más recursos, retos y herramientas.', 1499, 11999,
  array['Biblioteca completa','Retos incluidos en la membresía','Meditaciones premium','Recetas y planificador','Rutinas de ejercicio','Personalización avanzada'], 1),
('premium','Volver a Ti Premium','La experiencia más completa de bienestar.', 2999, null,
  array['Todo lo incluido en Plus','Programas especializados','Masterclasses exclusivas','Encuentros grupales'], 2)
on conflict (id) do nothing;

-- Suscripción vigente. SOLO la escribe el servidor (webhook de Stripe verificado, con service_role).
create table if not exists suscripciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  plan text not null references planes,
  proveedor text not null default 'stripe' check (proveedor in ('stripe','apple','google')),
  estado text not null,                -- active, trialing, past_due, canceled, unpaid, incomplete...
  intervalo text,                      -- month / year
  cliente_ext text,                    -- stripe customer id
  suscripcion_ext text unique,         -- stripe subscription id
  periodo_fin timestamptz,
  cancelar_al_final boolean not null default false,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now());
create index if not exists suscripciones_user on suscripciones (user_id);
alter table suscripciones enable row level security;
drop policy if exists sel on suscripciones;
create policy sel on suscripciones for select using (user_id = auth.uid() or es_admin());

-- Compras únicas (retos de pago, programas especiales). Solo las escribe el servidor.
create table if not exists compras (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  tipo text not null check (tipo in ('reto','programa')),
  producto text not null,              -- id del reto o código del programa
  importe_cents int, moneda text,
  pago_ext text unique,                -- stripe checkout session id
  estado text not null default 'pagada' check (estado in ('pagada','reembolsada')),
  creado timestamptz not null default now());
create index if not exists compras_user on compras (user_id);
alter table compras enable row level security;
drop policy if exists sel on compras;
create policy sel on compras for select using (user_id = auth.uid() or es_admin());

-- Accesos concedidos a mano por el Dr. Adam (regalos, becas, cortesías, programas)
create table if not exists accesos_manuales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  nivel text check (nivel in ('plus','premium')),
  programa text,
  motivo text not null default '',
  hasta timestamptz,
  creado timestamptz not null default now(),
  check (nivel is not null or programa is not null));
alter table accesos_manuales enable row level security;
drop policy if exists sel on accesos_manuales; drop policy if exists adm on accesos_manuales;
create policy sel on accesos_manuales for select using (user_id = auth.uid() or es_admin());
create policy adm on accesos_manuales for all using (es_admin()) with check (es_admin());

-- Ajustes de la plataforma (una fila)
create table if not exists ajustes_app (
  id int primary key default 1 check (id = 1),
  acompanamiento_incluye_premium boolean not null default true,  -- clientas 1:1 activas tienen Premium
  acompanamiento_url text not null default 'https://volver-a-ti.github.io/',
  crisis_texto text not null default 'No estás sola. Si sientes que tu vida o la de otra persona corre peligro, llama ahora al número de emergencias de tu país (por ejemplo 911 o 112). Si puedes, busca a alguien de confianza que esté contigo.',
  crisis_lineas jsonb not null default '[]'::jsonb,             -- [{pais, nombre, telefono}] a revisar por el Dr. Adam
  aviso_medico text not null default 'Volver a Ti es una herramienta de bienestar y educación. No sustituye la atención médica, psicológica ni psiquiátrica, ni realiza diagnósticos.');
insert into ajustes_app (id) values (1) on conflict do nothing;
alter table ajustes_app enable row level security;
drop policy if exists sel on ajustes_app; drop policy if exists adm on ajustes_app;
create policy sel on ajustes_app for select using (true);
create policy adm on ajustes_app for update using (es_admin()) with check (es_admin());

-- Nivel efectivo de una persona: gratis < plus < premium
create or replace function rango_nivel(n text) returns int language sql immutable as $$
  select case n when 'premium' then 2 when 'plus' then 1 else 0 end $$;

create or replace function nivel_acceso(uid uuid default auth.uid()) returns text
language sql stable security definer set search_path = public as $$
  with fuentes as (
    select 'premium'::text n where exists (select 1 from admins where user_id = uid)
    union all select 'premium' where exists (select 1 from equipo where user_id = uid)
    union all select s.plan from suscripciones s
      where s.user_id = uid and s.estado in ('active','trialing','past_due')
        and (s.periodo_fin is null or s.periodo_fin > now() - interval '3 days')
    union all select m.nivel from accesos_manuales m
      where m.user_id = uid and m.nivel is not null and (m.hasta is null or m.hasta > now())
    union all select 'premium' from perfiles p, ajustes_app a
      where p.id = uid and p.estado = 'activa' and p.origen = 'acompanamiento' and a.acompanamiento_incluye_premium)
  select coalesce((select n from fuentes order by rango_nivel(n) desc limit 1), 'gratis');
$$;

create or replace function tiene_acceso(requerido text) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and rango_nivel(nivel_acceso(auth.uid())) >= rango_nivel(requerido);
$$;

-- ===== 5. Contenidos (meditaciones, audios de sueño, recetas, rutinas, artículos, vídeos) =====
-- Ficha visible para todas (para descubrir); el detalle y el archivo, solo con el nivel adecuado.
create table if not exists contenidos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('meditacion','audio','sonido','respiracion','receta','rutina','articulo','video','podcast','reflexion')),
  seccion text not null check (seccion in ('descansa','respira','nutre','muevete','interior','biblioteca')),
  categoria text not null default '',
  titulo text not null,
  resumen text not null default '',
  portada text,                        -- ruta pública (bucket portadas) o URL
  duracion_min int,
  etiquetas text[] not null default '{}',   -- p. ej. 'manana','noche','necesito:descansar','nivel:principiante'
  acceso text not null default 'gratis' check (acceso in ('gratis','plus','premium')),
  provisional boolean not null default true,  -- contenido de ejemplo pendiente de material oficial
  publicado boolean not null default false,
  publicar_en timestamptz not null default now(),
  orden int not null default 0,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now());
create index if not exists contenidos_seccion on contenidos (seccion, publicado, orden);
alter table contenidos enable row level security;
drop policy if exists sel on contenidos; drop policy if exists adm on contenidos;
create policy sel on contenidos for select using ((auth.uid() is not null and publicado and publicar_en <= now()) or es_editora());
create policy adm on contenidos for all using (es_editora()) with check (es_editora());

create table if not exists contenido_detalle (
  contenido_id uuid primary key references contenidos on delete cascade,
  media text,                          -- ruta en bucket 'contenido' (audio/vídeo) o URL externa
  cuerpo jsonb not null default '{}'::jsonb   -- receta: ingredientes, pasos, porciones, alergenos, nutricion(verificada)
                                              -- rutina: nivel, equipamiento, pasos[{nombre, segundos}], advertencias
                                              -- respiracion: patron {inhala, sostiene, exhala, pausa}, ciclos
                                              -- articulo/reflexion: texto
);
alter table contenido_detalle enable row level security;
drop policy if exists sel on contenido_detalle; drop policy if exists adm on contenido_detalle;
create policy sel on contenido_detalle for select using (
  es_editora() or exists (select 1 from contenidos c where c.id = contenido_id
    and c.publicado and c.publicar_en <= now() and tiene_acceso(c.acceso)));
create policy adm on contenido_detalle for all using (es_editora()) with check (es_editora());

-- ===== 6. Motor de retos =====
create table if not exists retos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  titulo text not null,
  subtitulo text not null default '',
  descripcion text not null default '',
  portada text,
  video_intro text,
  duracion_dias int not null check (duracion_dias between 1 and 365),
  semanas jsonb not null default '[]'::jsonb,   -- [{n, titulo, descripcion}]
  modalidad text not null default 'individual' check (modalidad in ('individual','grupal','ambas')),
  acceso text not null default 'gratis' check (acceso in ('gratis','plus','premium','pago','programa')),
  precio_cents int,                    -- para acceso 'pago'
  stripe_price text,
  incluido_en text check (incluido_en in ('plus','premium')),   -- un reto de pago puede venir incluido en un plan
  programa text,                       -- para acceso 'programa'
  comunidad boolean not null default false,
  certificado boolean not null default true,
  destacado boolean not null default false,
  inicio date, fin date,               -- ventana opcional de disponibilidad
  provisional boolean not null default true,
  publicado boolean not null default false,
  orden int not null default 0,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now());
alter table retos enable row level security;
drop policy if exists sel on retos; drop policy if exists adm on retos;
-- Ficha pública (también sin sesión) para las páginas de presentación que se comparten
create policy sel on retos for select using (publicado or es_editora());
create policy adm on retos for all using (es_editora()) with check (es_editora());

create or replace function puede_ver_reto(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select es_editora() or exists (
    select 1 from retos r where r.id = rid and r.publicado and auth.uid() is not null and (
      r.acceso = 'gratis'
      or (r.acceso in ('plus','premium') and tiene_acceso(r.acceso))
      or (r.acceso = 'pago' and (
            (r.incluido_en is not null and tiene_acceso(r.incluido_en))
            or exists (select 1 from compras c where c.user_id = auth.uid() and c.tipo = 'reto' and c.producto = r.id::text and c.estado = 'pagada')))
      or (r.acceso = 'programa' and (
            exists (select 1 from compras c where c.user_id = auth.uid() and c.tipo = 'programa' and c.producto = r.programa and c.estado = 'pagada')
            or exists (select 1 from accesos_manuales m where m.user_id = auth.uid() and m.programa = r.programa and (m.hasta is null or m.hasta > now()))))));
$$;

-- Cada día se construye con bloques reutilizables (editor visual del panel)
-- tipos: texto, video, audio, contenido, reflexion, pregunta, checklist, descargable, habito
create table if not exists reto_dias (
  id uuid primary key default gen_random_uuid(),
  reto_id uuid not null references retos on delete cascade,
  dia int not null check (dia >= 1),
  titulo text not null default '',
  bloques jsonb not null default '[]'::jsonb,
  unique (reto_id, dia));
alter table reto_dias enable row level security;
drop policy if exists sel on reto_dias; drop policy if exists adm on reto_dias;
-- El día 1 se puede ver como muestra; el resto, con acceso
create policy sel on reto_dias for select using (
  puede_ver_reto(reto_id) or (dia = 1 and auth.uid() is not null and exists (select 1 from retos r where r.id = reto_id and r.publicado)));
create policy adm on reto_dias for all using (es_editora()) with check (es_editora());

-- Ediciones grupales con fecha
create table if not exists ediciones (
  id uuid primary key default gen_random_uuid(),
  reto_id uuid not null references retos on delete cascade,
  nombre text not null,
  inicio date not null,
  cupo int,
  abierta boolean not null default true,
  creado timestamptz not null default now());
alter table ediciones enable row level security;
drop policy if exists sel on ediciones; drop policy if exists adm on ediciones;
create policy sel on ediciones for select using (auth.uid() is not null);
create policy adm on ediciones for all using (es_editora()) with check (es_editora());

create table if not exists inscripciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  reto_id uuid not null references retos on delete cascade,
  edicion_id uuid references ediciones on delete set null,
  inicio date not null default current_date,
  estado text not null default 'activa' check (estado in ('activa','pausada','completada','abandonada')),
  completado timestamptz,
  creado timestamptz not null default now());
create unique index if not exists inscripcion_activa on inscripciones (user_id, reto_id) where estado in ('activa','pausada');
alter table inscripciones enable row level security;
drop policy if exists sel on inscripciones; drop policy if exists ins on inscripciones;
drop policy if exists upd on inscripciones; drop policy if exists del on inscripciones;
create policy sel on inscripciones for select using (user_id = auth.uid());
create policy ins on inscripciones for insert with check (user_id = auth.uid() and puede_ver_reto(reto_id));
create policy upd on inscripciones for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy del on inscripciones for delete using (user_id = auth.uid());

-- Progreso por día: respuestas y checklist son íntimos (solo ella)
create table if not exists progreso_dias (
  id uuid primary key default gen_random_uuid(),
  inscripcion_id uuid not null references inscripciones on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  dia int not null,
  respuestas jsonb not null default '{}'::jsonb,
  completado timestamptz,
  actualizado timestamptz not null default now(),
  unique (inscripcion_id, dia));
alter table progreso_dias enable row level security;
drop policy if exists propio on progreso_dias;
create policy propio on progreso_dias for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from inscripciones i where i.id = inscripcion_id and i.user_id = auth.uid()));

-- ===== 7. Hábitos =====
create table if not exists habitos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  clave text,                          -- 'agua', 'caminar', 'meditar'... o null si es propio
  nombre text not null,
  icono text not null default 'circulo',
  meta int not null default 1 check (meta between 1 and 50),   -- veces al día (agua: vasos)
  unidad text not null default '',
  momento text check (momento in ('manana','tarde','noche')),
  activo boolean not null default true,
  orden int not null default 0,
  creado timestamptz not null default now());
create unique index if not exists habito_clave on habitos (user_id, clave);   -- clave null (hábitos propios) no choca
alter table habitos enable row level security;
drop policy if exists propio on habitos;
create policy propio on habitos for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists habito_registros (
  habito_id uuid not null references habitos on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  fecha date not null,
  valor int not null default 1 check (valor between 0 and 50),
  primary key (habito_id, fecha));
create index if not exists habito_registros_user on habito_registros (user_id, fecha);
alter table habito_registros enable row level security;
drop policy if exists propio on habito_registros;
create policy propio on habito_registros for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from habitos h where h.id = habito_id and h.user_id = auth.uid()));

-- ===== 8. Mi interior y descanso (íntimo: solo ella) =====
create table if not exists checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  fecha date not null default current_date,
  animo int not null check (animo between 1 and 5),
  emociones text[] not null default '{}',
  energia int check (energia between 1 and 5),
  necesidad text,
  creado timestamptz not null default now());
create index if not exists checkins_user on checkins (user_id, fecha desc);
alter table checkins enable row level security;
drop policy if exists propio on checkins;
create policy propio on checkins for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists diario (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  tipo text not null default 'libre' check (tipo in ('libre','gratitud','carta','estres','reflexion','intencion')),
  titulo text not null default '',
  texto text not null default '',
  emocion text,
  intensidad int check (intensidad between 1 and 5),
  fecha date not null default current_date,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now());
create index if not exists diario_user on diario (user_id, fecha desc);
alter table diario enable row level security;
drop policy if exists propio on diario;
create policy propio on diario for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists sueno (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  fecha date not null,                 -- la mañana en que se despierta
  acostarse time, levantarse time,
  despertares int check (despertares between 0 and 30),
  calidad int check (calidad between 1 and 5),
  nota text not null default '',
  unique (user_id, fecha));
alter table sueno enable row level security;
drop policy if exists propio on sueno;
create policy propio on sueno for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists favoritos (
  user_id uuid not null references auth.users on delete cascade,
  contenido_id uuid not null references contenidos on delete cascade,
  creado timestamptz not null default now(),
  primary key (user_id, contenido_id));
alter table favoritos enable row level security;
drop policy if exists propio on favoritos;
create policy propio on favoritos for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists historial (
  user_id uuid not null references auth.users on delete cascade,
  contenido_id uuid not null references contenidos on delete cascade,
  posicion_seg int not null default 0,
  completado boolean not null default false,
  actualizado timestamptz not null default now(),
  primary key (user_id, contenido_id));
alter table historial enable row level security;
drop policy if exists propio on historial;
create policy propio on historial for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ===== 9. Mensaje diario del Dr. Adam =====
create table if not exists mensajes_dia (
  id uuid primary key default gen_random_uuid(),
  fecha date not null unique,
  texto text not null,
  audio text,
  provisional boolean not null default false,
  creado timestamptz not null default now());
alter table mensajes_dia enable row level security;
drop policy if exists sel on mensajes_dia; drop policy if exists adm on mensajes_dia;
-- +1 día de margen: «hoy» de la usuaria puede ir por delante de UTC según su zona horaria
create policy sel on mensajes_dia for select using ((auth.uid() is not null and fecha <= current_date + 1) or es_editora());
create policy adm on mensajes_dia for all using (es_editora()) with check (es_editora());

-- ===== 10. Analítica propia y respetuosa =====
-- Solo nombres de evento y propiedades NO sensibles (nunca texto del diario, emociones ni salud).
create table if not exists eventos (
  id bigserial primary key,
  user_id uuid references auth.users on delete cascade,
  nombre text not null check (nombre ~ '^[a-z_]{2,40}$'),
  props jsonb not null default '{}'::jsonb check (octet_length(props::text) < 500),
  creado timestamptz not null default now());
create index if not exists eventos_nombre on eventos (nombre, creado);
create index if not exists eventos_user on eventos (user_id, creado);
alter table eventos enable row level security;
drop policy if exists ins on eventos;
create policy ins on eventos for insert with check (user_id = auth.uid());

-- Idempotencia del webhook de pagos
create table if not exists stripe_eventos (id text primary key, tipo text, recibido timestamptz not null default now());
alter table stripe_eventos enable row level security;   -- sin políticas: solo service_role

-- ===== 11. Funciones =====
-- Métricas agregadas para el panel (sin datos individuales ni íntimos)
create or replace function metricas_resumen() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not es_admin() then raise exception 'solo administración'; end if;
  with usuarias as (select id, creado from perfiles where origen = 'app'),
  act as (select distinct user_id, creado::date d from eventos where creado > now() - interval '120 days'),
  subs as (select distinct on (user_id) user_id, plan, intervalo, estado from suscripciones
           where estado in ('active','trialing','past_due') order by user_id, actualizado desc),
  ret as (
    select n, count(*) filter (where exists (select 1 from act a where a.user_id = u.id and a.d >= (u.creado::date + n))) ::numeric
              / nullif(count(*),0) tasa
    from usuarias u cross join (values (7),(30),(90)) v(n)
    where u.creado < now() - make_interval(days => n) group by n)
  select jsonb_build_object(
    'registradas', (select count(*) from usuarias),
    'nuevas_7d', (select count(*) from usuarias where creado > now() - interval '7 days'),
    'dau', (select count(distinct user_id) from act where d = current_date),
    'mau', (select count(distinct user_id) from act where d > current_date - 30),
    'onboarding_completo', (select count(*) from perfil_bienestar where onboarding_completo is not null),
    'subs_por_plan', (select coalesce(jsonb_object_agg(plan, c), '{}') from (select plan, count(*) c from subs group by plan) x),
    'mrr_cents', (select coalesce(sum(case when s.intervalo = 'year' then p.precio_anual_cents / 12.0 else p.precio_mensual_cents end), 0)::int
                  from subs s join planes p on p.id = s.plan where s.estado in ('active','past_due')),
    'cancelaciones_30d', (select count(*) from suscripciones where estado = 'canceled' and actualizado > now() - interval '30 days'),
    'nuevas_subs_30d', (select count(*) from suscripciones where creado > now() - interval '30 days'),
    'compras_30d_cents', (select coalesce(sum(importe_cents),0) from compras where estado = 'pagada' and creado > now() - interval '30 days'),
    'conversion', (select round(count(distinct s.user_id)::numeric / nullif((select count(*) from usuarias),0), 4) from subs s),
    'retencion', (select coalesce(jsonb_object_agg('d' || n, round(tasa, 4)), '{}') from ret),
    'retos_populares', (select coalesce(jsonb_agg(x), '[]') from (
        select r.titulo, count(i.*) inscritas, count(i.*) filter (where i.estado = 'completada') completadas
        from retos r left join inscripciones i on i.reto_id = r.id group by r.id order by 2 desc limit 8) x),
    'actividades', (select coalesce(jsonb_agg(x), '[]') from (
        select nombre, count(*) veces from eventos where creado > now() - interval '30 days' group by nombre order by 2 desc limit 12) x),
    'embudo', jsonb_build_object(
        'registro', (select count(*) from usuarias where creado > now() - interval '30 days'),
        'bienvenida', (select count(*) from perfil_bienestar b join usuarias u on u.id = b.user_id where u.creado > now() - interval '30 days' and b.onboarding_completo is not null),
        'primer_reto', (select count(distinct i.user_id) from inscripciones i join usuarias u on u.id = i.user_id where u.creado > now() - interval '30 days'),
        'vio_planes', (select count(distinct e.user_id) from eventos e join usuarias u on u.id = e.user_id where e.nombre = 'ver_planes' and u.creado > now() - interval '30 days'),
        'suscrita', (select count(distinct s.user_id) from suscripciones s join usuarias u on u.id = s.user_id where u.creado > now() - interval '30 days'))
  ) into r;
  return r;
end $$;

-- Lista de usuarias para el panel: datos de cuenta y nivel, nunca datos íntimos
create or replace function admin_usuarias(buscar text default '', limite int default 50, desde int default 0)
returns table (id uuid, nombre text, email text, origen text, estado text, nivel text, creado timestamptz, ultima_visita timestamptz, retos_activos bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (es_admin() or tiene_rol('soporte')) then raise exception 'sin permiso'; end if;
  return query select p.id, p.nombre, p.email, p.origen, p.estado, nivel_acceso(p.id), p.creado, p.ultima_visita,
    (select count(*) from inscripciones i where i.user_id = p.id and i.estado = 'activa')
  from perfiles p
  where buscar = '' or p.nombre ilike '%' || buscar || '%' or p.email ilike '%' || buscar || '%'
  order by p.creado desc limit least(limite, 200) offset desde;
end $$;

-- Retención: los eventos de analítica se borran a los 13 meses
create or replace function purgar_eventos() returns void language sql security definer set search_path = public as $$
  delete from eventos where creado < now() - interval '13 months' $$;

-- Auditoría en tablas que modifica el equipo
do $$ declare t text; begin
  foreach t in array array['equipo','planes','accesos_manuales','ajustes_app','contenidos','contenido_detalle','retos','reto_dias','ediciones','mensajes_dia'] loop
    execute format('drop trigger if exists auditar on %I', t);
    execute format('create trigger auditar after insert or update or delete on %I for each row execute function auditar()', t);
  end loop;
end $$;

-- ===== 12. Archivos =====
insert into storage.buckets (id, name, public) values ('contenido', 'contenido', false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('portadas', 'portadas', true) on conflict do nothing;
drop policy if exists c_sel on storage.objects; drop policy if exists c_adm on storage.objects;
drop policy if exists p_adm on storage.objects;
create or replace function uuid_seguro(t text) returns uuid language sql immutable as $$
  select case when t ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then t::uuid end $$;
-- contenido/<contenido_id>/archivo  ·  contenido/retos/<reto_id>/archivo
create policy c_sel on storage.objects for select using (bucket_id = 'contenido' and (
  es_editora()
  or exists (select 1 from contenidos c where c.id = uuid_seguro((storage.foldername(objects.name))[1])
             and c.publicado and c.publicar_en <= now() and tiene_acceso(c.acceso))
  or ((storage.foldername(objects.name))[1] = 'retos' and puede_ver_reto(uuid_seguro((storage.foldername(objects.name))[2])))));
create policy c_adm on storage.objects for all using (bucket_id in ('contenido','portadas') and es_editora())
  with check (bucket_id in ('contenido','portadas') and es_editora());

-- FIN de la estructura. Los contenidos de ejemplo están en 012_contenido_inicial.sql
