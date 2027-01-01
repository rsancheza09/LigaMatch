-- Quita lo que cargó datos-de-prueba.sql y nada más: se reconoce por sus ids fijos ("de300000…").
-- Con los equipos se van sus jugadores, partidos, solicitudes y sanciones. Los torneos quedan como están.
begin;
delete from public.schedule_deadlines where id::text like 'de300000-0000-4000-8000-%';
delete from public.teams where id::text like 'de300000-0000-4000-8000-%';
delete from public.users where id::text like 'de300000-0000-4000-8000-%';
commit;
