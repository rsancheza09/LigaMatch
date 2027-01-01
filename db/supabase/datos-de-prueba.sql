-- Datos inventados para probar cada perfil con "Ver como", dentro del torneo de LDA.
-- Se corre una vez en el SQL Editor de Supabase. Todo lleva ids fijos que empiezan con "de300000",
-- y limpiar-datos-de-prueba.sql los quita sin tocar nada más.
do $$
declare
  torneo public.tournaments;
  encontrados int;
  p text := 'de300000-0000-4000-8000-';
  u_admin uuid := (p || '000000000011')::uuid;
  u_encargado uuid := (p || '000000000012')::uuid;
  u_arbitro uuid := (p || '000000000013')::uuid;
  equipo uuid[] := array(select (p || lpad((100 + n)::text, 12, '0'))::uuid from generate_series(1, 4) n order by n);
  cancha uuid[] := array(select (p || lpad((200 + n)::text, 12, '0'))::uuid from generate_series(1, 4) n order by n);
  nombres text[] := array['Mateo', 'Luis', 'Diego', 'Andrés', 'Kevin', 'José', 'Bryan', 'Daniel', 'Esteban', 'Fabián', 'Gabriel'];
  apellidos text[] := array['Mora', 'Rojas', 'Vargas', 'Solano', 'Castro', 'Jiménez', 'Araya', 'Quesada', 'Campos', 'Alfaro', 'Brenes'];
  categoria public.tournament_age_categories;
  -- Próximo sábado a medianoche en Costa Rica: es la jornada 3.
  hoy date := (now() at time zone 'America/Costa_Rica')::date;
  sabado timestamptz := (hoy + case when extract(dow from hoy) = 6 then 7 else 6 - extract(dow from hoy)::int end)::timestamp at time zone 'America/Costa_Rica';
begin
  if exists (select 1 from public.users where id = u_admin) then
    raise exception 'Los datos de prueba ya están cargados.';
  end if;
  select count(*) into encontrados from public.tournaments where name ilike '%LDA%';
  if encontrados <> 1 then
    raise exception 'Se esperaba un solo torneo con "LDA" en el nombre y hay %.', encontrados;
  end if;
  select * into torneo from public.tournaments where name ilike '%LDA%';
  if exists (select 1 from public.matches where tournament_id = torneo.id) then
    raise exception 'El torneo "%" ya tiene partidos; los de prueba alterarían sus tablas.', torneo.name;
  end if;
  if torneo.category_type = 'ages' then
    -- Primero las que tienen bien el rango: hay categorías guardadas con los años al revés.
    select * into categoria from public.tournament_age_categories where tournament_id = torneo.id
    order by min_birth_year > max_birth_year, min_birth_year limit 1;
  end if;

  -- Sin contraseña válida: a estas cuentas solo se entra con "Ver como".
  insert into public.users (id, name, email, password_hash) values
    (u_admin, 'Admin de prueba', 'admin@prueba.invalid', '!'),
    (u_encargado, 'Encargado de prueba', 'encargado@prueba.invalid', '!'),
    (u_arbitro, 'Árbitro de prueba', 'arbitro@prueba.invalid', '!');
  insert into public.user_roles (user_id, role_id)
  select c.usuario, r.id
  from (values (u_admin, 'tournament_admin'), (u_encargado, 'team_admin'), (u_arbitro, 'referee')) c (usuario, rol)
  join public.roles r on r.name = c.rol;
  insert into public.tournament_admins (user_id, tournament_id) values (u_admin, torneo.id);
  insert into public.tournament_referees (user_id, tournament_id) values (u_arbitro, torneo.id);

  insert into public.teams (id, tournament_id, name, sport)
  select equipo[n], torneo.id, nombre, torneo.sport
  from unnest(array['Halcones de Prueba', 'Tigres de Prueba', 'Delfines de Prueba', 'Lobos de Prueba']) with ordinality e (nombre, n);
  insert into public.tournament_teams (tournament_id, team_id) select torneo.id, unnest(equipo);
  insert into public.team_members (team_id, user_id, is_admin) values (equipo[1], u_encargado, true);
  insert into public.team_venues (id, team_id, name, is_official, sort_order)
  select cancha[n], equipo[n], nombre, true, 1
  from unnest(array['Cancha Los Halcones', 'Cancha La Sabana', 'Cancha El Puerto', 'Cancha La Montaña']) with ordinality c (nombre, n);
  insert into public.team_uniforms (team_id, jersey_color, shorts_color, socks_color, sort_order) values
    (equipo[1], 'Rojo', 'Negro', 'Rojo', 1),
    (equipo[2], 'Amarillo', 'Azul', 'Amarillo', 1),
    (equipo[3], 'Celeste', 'Blanco', 'Celeste', 1),
    (equipo[4], 'Verde', 'Blanco', 'Verde', 1);
  insert into public.team_technical_staff (team_id, full_name, id_document_number, type, coach_license, sort_order)
  select t.id, s.cargo || ' ' || t.name, 'PRUEBA-T' || right(t.id::text, 1) || s.orden, s.tipo, s.licencia, s.orden
  from public.teams t
  cross join (values ('Entrenador', 'coach', 'Licencia C', 1), ('Asistente', 'assistant', null, 2)) s (cargo, tipo, licencia, orden)
  where t.id = any (equipo);

  -- Jugador n (1 a 11) del equipo e: id 1enn.
  insert into public.players (id, team_id, name, first_name, last_name, birth_year, tournament_age_category_id, id_document_number, sort_order)
  select (p || lpad((1000 + e * 100 + n)::text, 12, '0'))::uuid, equipo[e], nombres[n] || ' ' || a.apellido, nombres[n], a.apellido,
    case when categoria.id is null then 1998 + n % 6
      else categoria.min_birth_year + n % (greatest(categoria.max_birth_year - categoria.min_birth_year, 0) + 1) end,
    categoria.id, 'PRUEBA-' || e || lpad(n::text, 2, '0'), n
  from generate_series(1, 4) e
  cross join generate_series(1, 11) n
  cross join lateral (select apellidos[(n + e * 3) % 11 + 1]) a (apellido);

  -- Todos contra todos a dos vueltas. Las jornadas 1 y 2 ya se jugaron, la 3 tiene fecha y el resto está por programar.
  insert into public.matches (id, tournament_id, round, home_team_id, away_team_id, venue_id, referee_id, scheduled_at, status, home_score, away_score, match_events)
  select (p || lpad((300 + m.n)::text, 12, '0'))::uuid, torneo.id, m.jornada, equipo[m.local], equipo[m.visita],
    case when m.jornada <= 3 then cancha[m.local] end,
    case when m.jornada <= 3 then u_arbitro end,
    case when m.jornada <= 3 then sabado + make_interval(days => (m.jornada - 3) * 7, hours => case when m.n % 2 = 1 then 9 else 11 end) end,
    case when m.jornada <= 2 then 'played' else 'scheduled' end,
    case when m.jornada <= 2 then (select count(*) from unnest(m.goles) g where g > 0) end,
    case when m.jornada <= 2 then (select count(*) from unnest(m.goles) g where g < 0) end,
    case when m.jornada <= 2 then (
      select jsonb_agg(jsonb_build_object('type', 'goal', 'teamSide', case when g.n > 0 then 'home' else 'away' end,
        'playerId', j.id, 'playerName', j.name, 'minute', 12 + (g.orden - 1) * 19) order by g.orden)
      from unnest(m.goles) with ordinality g (n, orden)
      join public.players j on j.id = (p || lpad((1000 + case when g.n > 0 then m.local else m.visita end * 100 + abs(g.n))::text, 12, '0'))::uuid
    ) end
  -- goles: número del jugador que anotó, positivo si es del local y negativo si es de la visita.
  from (values
    (1, 1, 1, 2, array[10, 10, -8]), (2, 1, 3, 4, array[9, -11]),
    (3, 2, 3, 1, array[-10]), (4, 2, 4, 2, array[11, 7, -8, -8]),
    (5, 3, 1, 4, null), (6, 3, 2, 3, null),
    (7, 4, 1, 3, null), (8, 4, 2, 4, null),
    (9, 5, 2, 1, null), (10, 5, 4, 3, null),
    (11, 6, 4, 1, null), (12, 6, 3, 2, null)
  ) m (n, jornada, local, visita, goles);

  -- Jornada 3 con el plazo vencido; las demás, hasta el miércoles anterior a las 6 p. m. Si ya había un límite, se respeta.
  insert into public.schedule_deadlines (id, tournament_id, round, deadline_at)
  select (p || lpad((400 + j)::text, 12, '0'))::uuid, torneo.id, j,
    case when j = 3 then now() - interval '1 day' else sabado + make_interval(days => (j - 3) * 7 - 3, hours => 18) end
  from generate_series(3, 6) j
  on conflict (tournament_id, round) do nothing;

  -- Una solicitud pendiente de cada tipo, para aprobar o rechazar como Admin.
  insert into public.match_schedule_requests (match_id, tournament_id, team_id, requested_by, scheduled_at, venue_id, reason)
  values ((p || '000000000305')::uuid, torneo.id, equipo[1], u_encargado, sabado + interval '1 day 15 hours', cancha[1], 'La cancha está ocupada el sábado');
  insert into public.player_change_requests (tournament_id, team_id, subject, type, payload, requested_by_user_id) values
    (torneo.id, equipo[1], 'player', 'add', jsonb_strip_nulls(jsonb_build_object('name', 'Pablo Ureña', 'firstName', 'Pablo', 'lastName', 'Ureña',
      'birthYear', coalesce(categoria.min_birth_year, 2001), 'tournamentAgeCategoryId', categoria.id, 'idDocumentNumber', 'PRUEBA-199')), u_encargado),
    (torneo.id, equipo[1], 'staff', 'add', jsonb_build_object('fullName', 'Marta Salas', 'idDocumentNumber', 'PRUEBA-T19', 'type', 'masseur'), u_encargado);

  insert into public.team_sanctions (tournament_id, team_id, reason, amount, sanction_date, is_public, created_by) values
    (torneo.id, equipo[3], 'Llegó tarde al partido', 15000, (sabado at time zone 'America/Costa_Rica')::date - 14, true, u_admin),
    (torneo.id, equipo[1], 'Uniforme incompleto', 10000, (sabado at time zone 'America/Costa_Rica')::date - 7, false, u_admin);
end $$;

select t.name as torneo, count(distinct tt.team_id) as equipos, count(distinct m.id) as partidos
from public.tournaments t
join public.tournament_teams tt on tt.tournament_id = t.id
left join public.matches m on m.tournament_id = t.id
where tt.team_id::text like 'de300000-%'
group by t.name;
