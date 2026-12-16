-- LigaMatch: esquema inicial (33 migraciones de db/migraciones) para Supabase
begin;



CREATE TABLE public.backups (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    type character varying(64) NOT NULL,
    payload jsonb NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.conversation_participants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.conversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.knex_migrations (
    id integer NOT NULL,
    name character varying(255),
    batch integer,
    migration_time timestamp with time zone
);

CREATE SEQUENCE public.knex_migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.knex_migrations_id_seq OWNED BY public.knex_migrations.id;

CREATE TABLE public.knex_migrations_lock (
    index integer NOT NULL,
    is_locked integer
);

CREATE SEQUENCE public.knex_migrations_lock_index_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.knex_migrations_lock_index_seq OWNED BY public.knex_migrations_lock.index;

CREATE TABLE public.matches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tournament_id uuid NOT NULL,
    home_team_id uuid NOT NULL,
    away_team_id uuid NOT NULL,
    round integer DEFAULT 1 NOT NULL,
    scheduled_at timestamp with time zone,
    home_score integer,
    away_score integer,
    status character varying(20) DEFAULT 'scheduled'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    group_id uuid,
    suspended_match_id uuid,
    venue_id uuid,
    is_manual boolean DEFAULT false NOT NULL,
    statistics jsonb,
    match_events jsonb,
    match_extra_points jsonb,
    match_penalties jsonb,
    CONSTRAINT chk_matches_teams_different CHECK ((home_team_id <> away_team_id))
);

CREATE TABLE public.messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid NOT NULL,
    sender_id uuid NOT NULL,
    body text NOT NULL,
    email_sent_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    type character varying(64) NOT NULL,
    title character varying(255) NOT NULL,
    body text,
    link character varying(512),
    read_at timestamp with time zone,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.password_reset_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    token character varying(64) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.player_change_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tournament_id uuid NOT NULL,
    team_id uuid NOT NULL,
    player_id uuid,
    type character varying(16) NOT NULL,
    payload jsonb NOT NULL,
    requested_by_user_id uuid NOT NULL,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    decided_at timestamp with time zone,
    decided_by_user_id uuid,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.player_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    player_id uuid NOT NULL,
    document_type character varying(64) NOT NULL,
    file_url character varying(1024) NOT NULL,
    file_name character varying(255),
    mime_type character varying(128),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.player_tournament_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    player_id uuid NOT NULL,
    tournament_id uuid NOT NULL,
    tournament_age_category_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.players (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    team_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    birth_year integer,
    tournament_age_category_id uuid,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    first_name character varying(255),
    last_name character varying(255),
    birth_date date,
    id_document_type character varying(64),
    id_document_number character varying(64),
    guardian_name character varying(255),
    guardian_relation character varying(64),
    guardian_phone character varying(64),
    guardian_email character varying(255),
    photo_url character varying(1024),
    guardian_id_number character varying(64),
    sort_order integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL
);

CREATE TABLE public.roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(50) NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.team_invitations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    team_id uuid NOT NULL,
    email character varying(255) NOT NULL,
    token character varying(64) NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.team_members (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    team_id uuid NOT NULL,
    user_id uuid NOT NULL,
    is_admin boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.team_technical_staff (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    team_id uuid NOT NULL,
    full_name character varying(255) NOT NULL,
    id_document_number character varying(64) NOT NULL,
    type character varying(32) NOT NULL,
    coach_license character varying(255),
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    photo_url character varying(1024)
);

CREATE TABLE public.team_uniforms (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    team_id uuid NOT NULL,
    jersey_color character varying(64) NOT NULL,
    shorts_color character varying(64) NOT NULL,
    socks_color character varying(64) NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.team_venues (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    team_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    is_official boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.teams (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tournament_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    owner_email character varying(255),
    description character varying(500),
    group_id uuid,
    sport character varying(50) NOT NULL,
    logo_url text
);

CREATE TABLE public.tournament_admins (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    tournament_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.tournament_age_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tournament_id uuid NOT NULL,
    name character varying(100) NOT NULL,
    min_birth_year integer NOT NULL,
    max_birth_year integer NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.tournament_broadcasts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tournament_id uuid NOT NULL,
    sender_id uuid NOT NULL,
    body text NOT NULL,
    sent_count integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.tournament_groups (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    tournament_id uuid NOT NULL,
    name character varying(100) NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.tournament_teams (
    tournament_id uuid NOT NULL,
    team_id uuid NOT NULL,
    group_id uuid,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.tournaments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_by uuid,
    sport character varying(50) NOT NULL,
    category_type character varying(20) DEFAULT 'none'::character varying NOT NULL,
    tournament_type character varying(50),
    name character varying(255) NOT NULL,
    description text,
    start_date date,
    end_date date,
    location character varying(255),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    logo_url text,
    is_public boolean DEFAULT false NOT NULL,
    public_page_colors jsonb,
    slug character varying(255) NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    is_single_venue boolean DEFAULT false NOT NULL,
    venue_name character varying(255),
    standings_order jsonb
);

CREATE TABLE public.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email character varying(255) NOT NULL,
    password_hash character varying(255) NOT NULL,
    name character varying(255),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    plan character varying(20) DEFAULT 'free'::character varying NOT NULL
);

ALTER TABLE ONLY public.knex_migrations ALTER COLUMN id SET DEFAULT nextval('public.knex_migrations_id_seq'::regclass);

ALTER TABLE ONLY public.knex_migrations_lock ALTER COLUMN index SET DEFAULT nextval('public.knex_migrations_lock_index_seq'::regclass);

INSERT INTO public.knex_migrations VALUES (1, '20250220000001_create_users_and_roles.ts', 1, '2026-12-16 21:11:22.661+00');
INSERT INTO public.knex_migrations VALUES (2, '20250220000002_create_tournaments.ts', 1, '2026-12-16 21:11:22.673+00');
INSERT INTO public.knex_migrations VALUES (3, '20250220000003_create_teams.ts', 1, '2026-12-16 21:11:22.68+00');
INSERT INTO public.knex_migrations VALUES (4, '20250220000004_add_pro_features.ts', 1, '2026-12-16 21:11:22.681+00');
INSERT INTO public.knex_migrations VALUES (5, '20250220000005_add_tournament_slug.ts', 1, '2026-12-16 21:11:22.685+00');
INSERT INTO public.knex_migrations VALUES (6, '20250220000006_teams_invitations_players.ts', 1, '2026-12-16 21:11:22.694+00');
INSERT INTO public.knex_migrations VALUES (7, '20250220000007_create_matches.ts', 1, '2026-12-16 21:11:22.7+00');
INSERT INTO public.knex_migrations VALUES (8, '20250220000008_add_tournament_status.ts', 1, '2026-12-16 21:11:22.701+00');
INSERT INTO public.knex_migrations VALUES (9, '20250220000009_tournament_groups.ts', 1, '2026-12-16 21:11:22.708+00');
INSERT INTO public.knex_migrations VALUES (10, '20250220000010_match_suspended.ts', 1, '2026-12-16 21:11:22.71+00');
INSERT INTO public.knex_migrations VALUES (11, '20250220000011_team_venues.ts', 1, '2026-12-16 21:11:22.714+00');
INSERT INTO public.knex_migrations VALUES (12, '20250220000012_tournament_single_venue.ts', 1, '2026-12-16 21:11:22.715+00');
INSERT INTO public.knex_migrations VALUES (13, '20250220000013_matches_is_manual.ts', 1, '2026-12-16 21:11:22.717+00');
INSERT INTO public.knex_migrations VALUES (14, '20250220000014_match_statistics.ts', 1, '2026-12-16 21:11:22.718+00');
INSERT INTO public.knex_migrations VALUES (15, '20250220000015_tournament_standings_order.ts', 1, '2026-12-16 21:11:22.719+00');
INSERT INTO public.knex_migrations VALUES (16, '20250220000016_logo_base64.ts', 1, '2026-12-16 21:11:22.721+00');
INSERT INTO public.knex_migrations VALUES (17, '20250220000017_match_events_extras.ts', 1, '2026-12-16 21:11:22.722+00');
INSERT INTO public.knex_migrations VALUES (18, '20250220000018_tournament_teams_many_to_many.ts', 1, '2026-12-16 21:11:22.728+00');
INSERT INTO public.knex_migrations VALUES (19, '20250220000019_team_logo.ts', 1, '2026-12-16 21:11:22.729+00');
INSERT INTO public.knex_migrations VALUES (20, '20250220100000_password_reset_tokens.ts', 1, '2026-12-16 21:11:22.735+00');
INSERT INTO public.knex_migrations VALUES (21, '20250220110000_notifications.ts', 1, '2026-12-16 21:11:22.741+00');
INSERT INTO public.knex_migrations VALUES (22, '20250220110001_conversations_messages.ts', 1, '2026-12-16 21:11:22.753+00');
INSERT INTO public.knex_migrations VALUES (23, '20250220120000_tournament_broadcasts.ts', 1, '2026-12-16 21:11:22.759+00');
INSERT INTO public.knex_migrations VALUES (24, '20250220130000_backups.ts', 1, '2026-12-16 21:11:22.764+00');
INSERT INTO public.knex_migrations VALUES (25, '20250220140000_player_change_requests.ts', 1, '2026-12-16 21:11:22.774+00');
INSERT INTO public.knex_migrations VALUES (26, '20250220160000_player_extended_and_documents.ts', 1, '2026-12-16 21:11:22.78+00');
INSERT INTO public.knex_migrations VALUES (27, '20250220170000_player_guardian_id_number.ts', 1, '2026-12-16 21:11:22.781+00');
INSERT INTO public.knex_migrations VALUES (28, '20250220200000_player_tournament_categories.ts', 1, '2026-12-16 21:11:22.787+00');
INSERT INTO public.knex_migrations VALUES (29, '20250220210000_players_sort_order.ts', 1, '2026-12-16 21:11:22.789+00');
INSERT INTO public.knex_migrations VALUES (30, '20250220220000_team_technical_staff.ts', 1, '2026-12-16 21:11:22.792+00');
INSERT INTO public.knex_migrations VALUES (31, '20250220220001_team_uniforms.ts', 1, '2026-12-16 21:11:22.795+00');
INSERT INTO public.knex_migrations VALUES (32, '20250220230000_player_status.ts', 1, '2026-12-16 21:11:22.797+00');
INSERT INTO public.knex_migrations VALUES (33, '20250220240000_technical_staff_photo.ts', 1, '2026-12-16 21:11:22.798+00');

INSERT INTO public.knex_migrations_lock VALUES (1, 0);

INSERT INTO public.roles VALUES ('1b603795-a561-484a-82bc-e5f0487f5813', 'system_admin', '2026-12-16 21:11:22.633033+00', '2026-12-16 21:11:22.633033+00');
INSERT INTO public.roles VALUES ('770c4d5c-5f01-40e2-bc6c-4ec93de65184', 'tournament_admin', '2026-12-16 21:11:22.633033+00', '2026-12-16 21:11:22.633033+00');
INSERT INTO public.roles VALUES ('f9d67a85-6610-458d-95a9-7f22b87a7d54', 'team_admin', '2026-12-16 21:11:22.633033+00', '2026-12-16 21:11:22.633033+00');

SELECT pg_catalog.setval('public.knex_migrations_id_seq', 33, true);

SELECT pg_catalog.setval('public.knex_migrations_lock_index_seq', 1, true);

ALTER TABLE ONLY public.backups
    ADD CONSTRAINT backups_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.conversation_participants
    ADD CONSTRAINT conversation_participants_conversation_id_user_id_unique UNIQUE (conversation_id, user_id);

ALTER TABLE ONLY public.conversation_participants
    ADD CONSTRAINT conversation_participants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.knex_migrations_lock
    ADD CONSTRAINT knex_migrations_lock_pkey PRIMARY KEY (index);

ALTER TABLE ONLY public.knex_migrations
    ADD CONSTRAINT knex_migrations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_token_unique UNIQUE (token);

ALTER TABLE ONLY public.player_change_requests
    ADD CONSTRAINT player_change_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.player_documents
    ADD CONSTRAINT player_documents_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.player_tournament_categories
    ADD CONSTRAINT player_tournament_categories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.player_tournament_categories
    ADD CONSTRAINT player_tournament_categories_player_id_tournament_id_unique UNIQUE (player_id, tournament_id);

ALTER TABLE ONLY public.players
    ADD CONSTRAINT players_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_name_unique UNIQUE (name);

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.team_invitations
    ADD CONSTRAINT team_invitations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.team_invitations
    ADD CONSTRAINT team_invitations_team_id_email_unique UNIQUE (team_id, email);

ALTER TABLE ONLY public.team_invitations
    ADD CONSTRAINT team_invitations_token_unique UNIQUE (token);

ALTER TABLE ONLY public.team_members
    ADD CONSTRAINT team_members_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.team_members
    ADD CONSTRAINT team_members_team_id_user_id_unique UNIQUE (team_id, user_id);

ALTER TABLE ONLY public.team_technical_staff
    ADD CONSTRAINT team_technical_staff_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.team_uniforms
    ADD CONSTRAINT team_uniforms_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.team_venues
    ADD CONSTRAINT team_venues_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tournament_admins
    ADD CONSTRAINT tournament_admins_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tournament_admins
    ADD CONSTRAINT tournament_admins_user_id_tournament_id_unique UNIQUE (user_id, tournament_id);

ALTER TABLE ONLY public.tournament_age_categories
    ADD CONSTRAINT tournament_age_categories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tournament_broadcasts
    ADD CONSTRAINT tournament_broadcasts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tournament_groups
    ADD CONSTRAINT tournament_groups_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tournament_teams
    ADD CONSTRAINT tournament_teams_pkey PRIMARY KEY (tournament_id, team_id);

ALTER TABLE ONLY public.tournaments
    ADD CONSTRAINT tournaments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tournaments
    ADD CONSTRAINT tournaments_slug_unique UNIQUE (slug);

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_role_id_unique UNIQUE (user_id, role_id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

CREATE INDEX backups_created_by_index ON public.backups USING btree (created_by);

CREATE INDEX backups_type_created_at_index ON public.backups USING btree (type, created_at);

CREATE INDEX conversation_participants_user_id_index ON public.conversation_participants USING btree (user_id);

CREATE UNIQUE INDEX matches_tournament_group_teams_round_unique ON public.matches USING btree (tournament_id, COALESCE(group_id, '00000000-0000-0000-0000-000000000000'::uuid), home_team_id, away_team_id, round);

CREATE INDEX messages_conversation_id_created_at_index ON public.messages USING btree (conversation_id, created_at);

CREATE INDEX notifications_user_id_created_at_index ON public.notifications USING btree (user_id, created_at);

CREATE INDEX notifications_user_id_read_at_index ON public.notifications USING btree (user_id, read_at);

CREATE INDEX password_reset_tokens_token_index ON public.password_reset_tokens USING btree (token);

CREATE INDEX password_reset_tokens_user_id_expires_at_index ON public.password_reset_tokens USING btree (user_id, expires_at);

CREATE INDEX player_change_requests_requested_by_user_id_index ON public.player_change_requests USING btree (requested_by_user_id);

CREATE INDEX player_change_requests_tournament_id_status_index ON public.player_change_requests USING btree (tournament_id, status);

CREATE INDEX tournament_broadcasts_tournament_id_created_at_index ON public.tournament_broadcasts USING btree (tournament_id, created_at);

ALTER TABLE ONLY public.backups
    ADD CONSTRAINT backups_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.conversation_participants
    ADD CONSTRAINT conversation_participants_conversation_id_foreign FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.conversation_participants
    ADD CONSTRAINT conversation_participants_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_away_team_id_foreign FOREIGN KEY (away_team_id) REFERENCES public.teams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_group_id_foreign FOREIGN KEY (group_id) REFERENCES public.tournament_groups(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_home_team_id_foreign FOREIGN KEY (home_team_id) REFERENCES public.teams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_suspended_match_id_foreign FOREIGN KEY (suspended_match_id) REFERENCES public.matches(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_tournament_id_foreign FOREIGN KEY (tournament_id) REFERENCES public.tournaments(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_venue_id_foreign FOREIGN KEY (venue_id) REFERENCES public.team_venues(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_conversation_id_foreign FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_sender_id_foreign FOREIGN KEY (sender_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.player_change_requests
    ADD CONSTRAINT player_change_requests_decided_by_user_id_foreign FOREIGN KEY (decided_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.player_change_requests
    ADD CONSTRAINT player_change_requests_player_id_foreign FOREIGN KEY (player_id) REFERENCES public.players(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.player_change_requests
    ADD CONSTRAINT player_change_requests_requested_by_user_id_foreign FOREIGN KEY (requested_by_user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.player_change_requests
    ADD CONSTRAINT player_change_requests_team_id_foreign FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.player_change_requests
    ADD CONSTRAINT player_change_requests_tournament_id_foreign FOREIGN KEY (tournament_id) REFERENCES public.tournaments(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.player_documents
    ADD CONSTRAINT player_documents_player_id_foreign FOREIGN KEY (player_id) REFERENCES public.players(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.player_tournament_categories
    ADD CONSTRAINT player_tournament_categories_player_id_foreign FOREIGN KEY (player_id) REFERENCES public.players(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.player_tournament_categories
    ADD CONSTRAINT player_tournament_categories_tournament_age_category_id_foreign FOREIGN KEY (tournament_age_category_id) REFERENCES public.tournament_age_categories(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.player_tournament_categories
    ADD CONSTRAINT player_tournament_categories_tournament_id_foreign FOREIGN KEY (tournament_id) REFERENCES public.tournaments(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.players
    ADD CONSTRAINT players_team_id_foreign FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.players
    ADD CONSTRAINT players_tournament_age_category_id_foreign FOREIGN KEY (tournament_age_category_id) REFERENCES public.tournament_age_categories(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.team_invitations
    ADD CONSTRAINT team_invitations_team_id_foreign FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.team_members
    ADD CONSTRAINT team_members_team_id_foreign FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.team_members
    ADD CONSTRAINT team_members_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.team_technical_staff
    ADD CONSTRAINT team_technical_staff_team_id_foreign FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.team_uniforms
    ADD CONSTRAINT team_uniforms_team_id_foreign FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.team_venues
    ADD CONSTRAINT team_venues_team_id_foreign FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_group_id_foreign FOREIGN KEY (group_id) REFERENCES public.tournament_groups(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_tournament_id_foreign FOREIGN KEY (tournament_id) REFERENCES public.tournaments(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tournament_admins
    ADD CONSTRAINT tournament_admins_tournament_id_foreign FOREIGN KEY (tournament_id) REFERENCES public.tournaments(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tournament_admins
    ADD CONSTRAINT tournament_admins_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tournament_age_categories
    ADD CONSTRAINT tournament_age_categories_tournament_id_foreign FOREIGN KEY (tournament_id) REFERENCES public.tournaments(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tournament_broadcasts
    ADD CONSTRAINT tournament_broadcasts_sender_id_foreign FOREIGN KEY (sender_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tournament_broadcasts
    ADD CONSTRAINT tournament_broadcasts_tournament_id_foreign FOREIGN KEY (tournament_id) REFERENCES public.tournaments(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tournament_groups
    ADD CONSTRAINT tournament_groups_tournament_id_foreign FOREIGN KEY (tournament_id) REFERENCES public.tournaments(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tournament_teams
    ADD CONSTRAINT tournament_teams_group_id_foreign FOREIGN KEY (group_id) REFERENCES public.tournament_groups(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.tournament_teams
    ADD CONSTRAINT tournament_teams_team_id_foreign FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tournament_teams
    ADD CONSTRAINT tournament_teams_tournament_id_foreign FOREIGN KEY (tournament_id) REFERENCES public.tournaments(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.tournaments
    ADD CONSTRAINT tournaments_created_by_foreign FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_role_id_foreign FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;



-- La app entra como postgres (se salta RLS). RLS sin políticas cierra las tablas a la API pública de Supabase.
alter table public.backups enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.conversations enable row level security;
alter table public.knex_migrations enable row level security;
alter table public.knex_migrations_lock enable row level security;
alter table public.matches enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.password_reset_tokens enable row level security;
alter table public.player_change_requests enable row level security;
alter table public.player_documents enable row level security;
alter table public.player_tournament_categories enable row level security;
alter table public.players enable row level security;
alter table public.roles enable row level security;
alter table public.team_invitations enable row level security;
alter table public.team_members enable row level security;
alter table public.team_technical_staff enable row level security;
alter table public.team_uniforms enable row level security;
alter table public.team_venues enable row level security;
alter table public.teams enable row level security;
alter table public.tournament_admins enable row level security;
alter table public.tournament_age_categories enable row level security;
alter table public.tournament_broadcasts enable row level security;
alter table public.tournament_groups enable row level security;
alter table public.tournament_teams enable row level security;
alter table public.tournaments enable row level security;
alter table public.user_roles enable row level security;
alter table public.users enable row level security;
commit;
