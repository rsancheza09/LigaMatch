import type { Plugin, Request, ResponseToolkit, Server } from '@hapi/hapi';
import Joi from 'joi';
import { createBadRequest, createNotFound } from '../errors';
import { Match, Tournament, TournamentAdmin, TournamentReferee, User } from '../models';
import { accountEmailPayload, uuidParam } from '../schemas';
import { appUrl, asegurarRol, ensureTournamentAdmin, notificar } from '../utils/permisos';
import { requireRole } from '../utils/requireRole';

/** Administradores y arbitraje de un torneo. */
const personas = async (tournamentId: string) => {
  const usuarios = (ids: ReturnType<typeof TournamentAdmin.query> | ReturnType<typeof TournamentReferee.query>) =>
    User.query().whereIn('id', ids).select('id', 'name', 'email', 'isActive').orderBy('email');
  const [admins, referees] = await Promise.all([
    usuarios(TournamentAdmin.query().where({ tournamentId }).select('userId')),
    usuarios(TournamentReferee.query().where({ tournamentId }).select('userId')),
  ]);
  return { admins, referees };
};

const list = async (request: Request) => {
  const { userId } = request.auth.credentials as { userId: string };
  const { id } = request.params as { id: string };
  await ensureTournamentAdmin(userId, id);
  return personas(id);
};

const add = (perfil: 'tournament_admin' | 'referee') => async (request: Request, h: ResponseToolkit) => {
  const { userId } = request.auth.credentials as { userId: string };
  const { id: tournamentId } = request.params as { id: string };
  if (perfil === 'tournament_admin') await requireRole(request, 'system_admin');
  else await ensureTournamentAdmin(userId, tournamentId);
  const tournament = await Tournament.query().findById(tournamentId);
  if (!tournament) throw createNotFound(request, 'errors.tournamentNotFound');

  const user = await User.query().findOne({ email: (request.payload as { email: string }).email.toLowerCase() });
  if (!user) throw createBadRequest(request, 'errors.accountNotFound');
  const tabla = perfil === 'tournament_admin' ? TournamentAdmin : TournamentReferee;
  await tabla.query().insert({ userId: user.id, tournamentId }).onConflict(['userId', 'tournamentId']).ignore();
  await asegurarRol(user.id, perfil);
  await notificar([user.id], {
    type: 'tournament_assigned',
    title: perfil === 'referee' ? `Arbitraje en ${tournament.name}` : `Ahora administras ${tournament.name}`,
    body: perfil === 'referee' ? 'Aquí verás los partidos que te asignen.' : 'Ya puedes manejar el torneo, sus equipos y el arbitraje.',
    link: `${appUrl()}/tournaments/${tournament.id}`,
    metadata: { tournamentId },
  });
  return h.response(await personas(tournamentId)).code(201);
};

const remove = (perfil: 'tournament_admin' | 'referee') => async (request: Request) => {
  const { userId } = request.auth.credentials as { userId: string };
  const { id: tournamentId, userId: personaId } = request.params as { id: string; userId: string };
  if (perfil === 'tournament_admin') {
    await requireRole(request, 'system_admin');
    await TournamentAdmin.query().where({ tournamentId, userId: personaId }).delete();
  } else {
    await ensureTournamentAdmin(userId, tournamentId);
    await TournamentReferee.query().where({ tournamentId, userId: personaId }).delete();
    // Los partidos ya jugados conservan quién los arbitró.
    await Match.query().where({ tournamentId, refereeId: personaId }).whereNot('status', 'played').patch({ refereeId: null });
  }
  return personas(tournamentId);
};

/** Partidos que arbitra la persona que inició sesión. */
const misPartidos = async (request: Request) => {
  const { userId } = request.auth.credentials as { userId: string };
  return Match.query()
    .select('id', 'tournamentId', 'round', 'scheduledAt', 'status', 'homeScore', 'awayScore')
    .where({ refereeId: userId })
    .withGraphFetched('[tournament, homeTeam, awayTeam, venue]')
    .modifyGraph('tournament', (qb) => qb.select('id', 'name', 'slug', 'isSingleVenue', 'venueName'))
    .modifyGraph('[homeTeam, awayTeam]', (qb) => qb.select('id', 'name', 'logoUrl'))
    .orderByRaw('scheduled_at asc nulls last, round asc');
};

export const staffRoutes: Plugin<void> = {
  name: 'staffRoutes',
  register: (server: Server) => {
    const conPersona = Joi.object({ id: Joi.string().uuid().required(), userId: Joi.string().uuid().required() });
    const opciones = (description: string, validate: object = {}) => ({
      auth: { mode: 'required' as const },
      tags: ['api', 'tournaments'],
      description,
      validate,
    });
    const alta = { params: uuidParam, payload: accountEmailPayload };
    server.route([
      {
        method: 'GET',
        path: '/tournaments/{id}/staff',
        options: opciones('Admins and referees of a tournament (tournament admin)', { params: uuidParam }),
        handler: list,
      },
      { method: 'POST', path: '/tournaments/{id}/admins', options: opciones('Add an admin (super admin)', alta), handler: add('tournament_admin') },
      {
        method: 'DELETE',
        path: '/tournaments/{id}/admins/{userId}',
        options: opciones('Remove an admin (super admin)', { params: conPersona }),
        handler: remove('tournament_admin'),
      },
      { method: 'POST', path: '/tournaments/{id}/referees', options: opciones('Add a referee (tournament admin)', alta), handler: add('referee') },
      {
        method: 'DELETE',
        path: '/tournaments/{id}/referees/{userId}',
        options: opciones('Remove a referee (tournament admin)', { params: conPersona }),
        handler: remove('referee'),
      },
      { method: 'GET', path: '/referee/matches', options: opciones('Matches assigned to the current referee'), handler: misPartidos },
    ]);
  },
};
