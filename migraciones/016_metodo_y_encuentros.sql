-- Volver a Ti · 016: solicitudes de entrevista del Método y encuentros en vivo (Premium)
-- Aditiva: solo crea tablas, políticas y una función nueva. No toca datos existentes.

-- ===== 1. Solicitudes de entrevista para el Método Volver a Ti (1:1) =====
-- Cualquiera puede enviar una solicitud (también sin cuenta). Solo administración puede leerlas y gestionarlas.
create table if not exists solicitudes_metodo (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete set null default auth.uid(),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 80),
  contacto text not null check (char_length(btrim(contacto)) between 3 and 120),
  motivo text not null default '' check (char_length(motivo) <= 1500),
  disponibilidad text not null default '' check (char_length(disponibilidad) <= 200),
  estado text not null default 'nueva' check (estado in ('nueva','contactada','entrevista','aceptada','descartada')),
  nota_interna text not null default '' check (char_length(nota_interna) <= 1500),
  creado timestamptz not null default now()
);
create index if not exists solicitudes_metodo_creado on solicitudes_metodo (creado desc);
alter table solicitudes_metodo enable row level security;
drop policy if exists enviar on solicitudes_metodo;
drop policy if exists ver on solicitudes_metodo;
drop policy if exists gestionar on solicitudes_metodo;
drop policy if exists borrar on solicitudes_metodo;
-- Al enviar, nadie puede hacerse pasar por otra cuenta ni marcar su propia solicitud
create policy enviar on solicitudes_metodo for insert to anon, authenticated
  with check (user_id is not distinct from auth.uid() and estado = 'nueva' and nota_interna = '');
create policy ver on solicitudes_metodo for select using (es_admin());
create policy gestionar on solicitudes_metodo for update using (es_admin()) with check (es_admin());
create policy borrar on solicitudes_metodo for delete using (es_admin());
grant insert on solicitudes_metodo to anon, authenticated;

-- ===== 2. Encuentros en vivo con el Dr. Adam (Premium) =====
-- Título y fecha visibles para todas (como invitación a Premium).
create table if not exists encuentros (
  id uuid primary key default gen_random_uuid(),
  titulo text not null default 'Encuentro en vivo con el Dr. Adam' check (char_length(titulo) between 1 and 120),
  descripcion text not null default '' check (char_length(descripcion) <= 600),
  fecha timestamptz not null,
  duracion_min int not null default 60 check (duracion_min between 10 and 240),
  creado timestamptz not null default now()
);
create index if not exists encuentros_fecha on encuentros (fecha);
alter table encuentros enable row level security;
drop policy if exists sel on encuentros;
drop policy if exists adm on encuentros;
create policy sel on encuentros for select using (true);
create policy adm on encuentros for all using (es_admin()) with check (es_admin());

-- El enlace para entrar vive en una tabla aparte: solo lo leen Premium y administración.
create table if not exists encuentro_enlaces (
  encuentro_id uuid primary key references encuentros on delete cascade,
  enlace text not null check (enlace ~* '^https://')
);
alter table encuentro_enlaces enable row level security;
drop policy if exists premium on encuentro_enlaces;
drop policy if exists adm on encuentro_enlaces;
create policy premium on encuentro_enlaces for select using (tiene_acceso('premium'));
create policy adm on encuentro_enlaces for all using (es_admin()) with check (es_admin());
