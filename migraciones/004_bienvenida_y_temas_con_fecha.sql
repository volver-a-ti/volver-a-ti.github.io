-- Mejoras 3 y 10 (2026-11-28): un tema puede abrirse en una fecha, y formulario de bienvenida.
alter table temas add column if not exists abre date;
alter table perfiles add column if not exists bienvenida jsonb;
