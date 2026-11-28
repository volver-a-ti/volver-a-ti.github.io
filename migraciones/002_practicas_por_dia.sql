-- Mejora (2026-11-28): cada práctica puede abrirse en un día concreto ("un día cada día").
alter table practicas add column if not exists desde date;
