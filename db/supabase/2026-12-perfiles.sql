-- Perfiles, arbitraje, sanciones y programación por jornada.
-- Equivale a db/migraciones/20261229000000_perfiles_programacion_sanciones.ts, para correrlo en el SQL Editor
-- de Supabase ANTES de publicar el código. Solo agrega: la versión anterior de la app sigue funcionando.
begin;

insert into public.roles (name) values ('referee') on conflict (name) do nothing;
alter table public.users add column is_active boolean not null default true;

create table public.tournament_referees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  created_at timestamptz not null default current_timestamp,
  updated_at timestamptz not null default current_timestamp,
  constraint tournament_referees_user_id_tournament_id_unique unique (user_id, tournament_id)
);
create index tournament_referees_tournament_id_index on public.tournament_referees (tournament_id);

alter table public.matches add column referee_id uuid references public.users (id) on delete set null;

alter table public.player_change_requests
  add column subject varchar(16) not null default 'player',
  add column staff_id uuid references public.team_technical_staff (id) on delete set null;

create table public.team_sanctions (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  reason varchar(1000) not null,
  amount numeric(12, 2),
  sanction_date date not null,
  is_public boolean not null default false,
  created_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default current_timestamp,
  updated_at timestamptz not null default current_timestamp
);
create index team_sanctions_tournament_id_index on public.team_sanctions (tournament_id);

create table public.schedule_deadlines (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  round integer not null,
  deadline_at timestamptz not null,
  created_at timestamptz not null default current_timestamp,
  updated_at timestamptz not null default current_timestamp,
  constraint schedule_deadlines_tournament_id_round_unique unique (tournament_id, round)
);

create table public.match_schedule_requests (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  requested_by uuid references public.users (id) on delete set null,
  scheduled_at timestamptz not null,
  venue_id uuid references public.team_venues (id) on delete set null,
  reason varchar(500),
  status varchar(16) not null default 'pending',
  decided_at timestamptz,
  decided_by uuid references public.users (id) on delete set null,
  created_at timestamptz not null default current_timestamp,
  updated_at timestamptz not null default current_timestamp
);
create index match_schedule_requests_tournament_id_status_index on public.match_schedule_requests (tournament_id, status);
create unique index match_schedule_requests_una_pendiente on public.match_schedule_requests (match_id) where status = 'pending';

-- La app se conecta como postgres; con RLS y sin políticas, nadie más llega a estas tablas.
alter table public.tournament_referees enable row level security;
alter table public.team_sanctions enable row level security;
alter table public.schedule_deadlines enable row level security;
alter table public.match_schedule_requests enable row level security;

insert into public.knex_migrations (name, batch, migration_time)
select '20261229000000_perfiles_programacion_sanciones.ts', coalesce(max(batch), 0) + 1, now() from public.knex_migrations;

commit;
