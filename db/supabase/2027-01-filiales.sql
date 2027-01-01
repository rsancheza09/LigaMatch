-- Filiales de LDA. Equivale a db/migraciones/20270101000000_filiales.ts, para correrlo en el SQL Editor de Supabase
-- ANTES de publicar el código. Solo agrega: la versión anterior de la app sigue funcionando.
begin;

alter table public.teams
  add column affiliate_key varchar(32),
  add column affiliate_team_id uuid,
  add constraint teams_tournament_id_affiliate_key_affiliate_team_id_unique unique (tournament_id, affiliate_key, affiliate_team_id);
alter table public.players
  add column affiliate_player_id uuid,
  add constraint players_team_id_affiliate_player_id_unique unique (team_id, affiliate_player_id);

insert into public.knex_migrations (name, batch, migration_time)
select '20270101000000_filiales.ts', coalesce(max(batch), 0) + 1, now() from public.knex_migrations;

commit;
