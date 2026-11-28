-- Mejoras 4 y 5 (2026-11-28): orden manual de los temas y "por qué este tema para ti".
alter table temas add column if not exists orden int;
alter table temas add column if not exists para_ti text default '';
