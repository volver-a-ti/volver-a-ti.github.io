-- Mejora 1 (2026-11-27): biblioteca de temas reutilizables. Solo el Dr. Adam la ve y la edita.
create table if not exists biblioteca (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descripcion text default '',
  enlace text default '',
  practicas jsonb not null default '[]'::jsonb,
  creado timestamptz not null default now());
alter table biblioteca enable row level security;
drop policy if exists adm on biblioteca;
create policy adm on biblioteca for all using (es_admin()) with check (es_admin());
