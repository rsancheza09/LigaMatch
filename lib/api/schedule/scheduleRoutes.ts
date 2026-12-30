import type { Plugin, Request, ResponseToolkit, Server } from '@hapi/hapi';
import Joi from 'joi';
import { createBadRequest, createConflict, createForbidden, createNotFound } from '../errors';
import { Match, MatchScheduleRequest, ScheduleDeadline, TeamMember, TeamVenue } from '../models';
import { matchSchedulePayload, scheduleDeadlinePayload, uuidParam } from '../schemas';
import {
  administradoresDeTorneo,
  appUrl,
  encargadosDeEquipos,
  ensureTeamAccess,
  ensureTournamentAdmin,
  hasTournamentAccess,
  isTournamentAdmin,
  notificar,
} from '../utils/permisos';

/**
 * Programación de partidos por los encargados:
 * - Programa el encargado del equipo local, hasta la fecha límite de la jornada.
 * - Cambiar un partido ya programado es una solicitud que decide el administrador.
 */

const cuando = (fecha: string | Date): string =>
  new Date(fecha).toLocaleString('es-CR', { timeZone: 'America/Costa_Rica', dateStyle: 'full', timeStyle: 'short' });

const conEquipos = (id: string) => Match.query().findById(id).withGraphFetched('[homeTeam, awayTeam, tournament]');

const nombre = (m: Match): string => `${m.homeTeam?.name} vs ${m.awayTeam?.name}`;

/** Avisa a los encargados de los dos equipos (menos a quien hizo el cambio). */
async function avisarProgramacion(match: Match, menos: string): Promise<void> {
  const encargados = await encargadosDeEquipos([match.homeTeamId, match.awayTeamId]);
  await notificar(encargados.filter((id) => id !== menos), {
    type: 'match_scheduled',
    title: `Programado: ${nombre(match)}`,
    body: `Jornada ${match.round}. ${cuando(match.scheduledAt as string)}.`,
    link: `${appUrl()}/tournaments/${match.tournamentId}`,
    metadata: { matchId: match.id, tournamentId: match.tournamentId },
  });
}

const listDeadlines = async (request: Request) => {
  const { id: tournamentId } = request.params as { id: string };
  const { userId } = request.auth.credentials as { userId: string };
  if (!(await hasTournamentAccess(userId, tournamentId))) throw createForbidden(request, 'errors.accessDenied');
  return ScheduleDeadline.query().where({ tournamentId }).select('round', 'deadlineAt').orderBy('round');
};

const saveDeadline = async (request: Request) => {
  const { userId } = request.auth.credentials as { userId: string };
  const { id: tournamentId, round } = request.params as unknown as { id: string; round: number };
  const { deadlineAt } = request.payload as { deadlineAt: string | null };
  await ensureTournamentAdmin(userId, tournamentId);
  if (!deadlineAt) {
    await ScheduleDeadline.query().where({ tournamentId, round }).delete();
  } else {
    if (!(await Match.query().findOne({ tournamentId, round }))) throw createBadRequest(request, 'errors.roundNotFound');
    await ScheduleDeadline.query().insert({ tournamentId, round, deadlineAt }).onConflict(['tournamentId', 'round']).merge(['deadlineAt']);
  }
  return ScheduleDeadline.query().where({ tournamentId }).select('round', 'deadlineAt').orderBy('round');
};

const scheduleMatch = async (request: Request, h: ResponseToolkit) => {
  const { userId } = request.auth.credentials as { userId: string };
  const { id: matchId } = request.params as { id: string };
  const { scheduledAt, reason, ...resto } = request.payload as { scheduledAt: string; venueId?: string | null; reason?: string | null };
  const match = await conEquipos(matchId);
  if (!match) throw createNotFound(request, 'errors.matchNotFound');

  const esAdmin = await isTournamentAdmin(userId, match.tournamentId);
  const esLocal = !!(await TeamMember.query().findOne({ userId, teamId: match.homeTeamId, isAdmin: true }));
  if (!esAdmin && !esLocal) throw createForbidden(request, 'errors.onlyHomeTeamSchedules');
  if (match.status !== 'scheduled') throw createBadRequest(request, 'errors.matchNotSchedulable');
  if (new Date(scheduledAt) <= new Date()) throw createBadRequest(request, 'errors.scheduleInPast');

  const venueId = match.tournament?.isSingleVenue || resto.venueId === undefined ? (match.venueId ?? null) : resto.venueId;
  if (venueId && venueId !== match.venueId && !(await TeamVenue.query().findOne({ id: venueId, teamId: match.homeTeamId }))) {
    throw createBadRequest(request, 'errors.venueMustBelongToHomeTeam');
  }

  if (esAdmin || !match.scheduledAt) {
    if (!esAdmin) {
      const limite = await ScheduleDeadline.query().findOne({ tournamentId: match.tournamentId, round: match.round });
      if (limite && new Date(limite.deadlineAt) < new Date()) throw createBadRequest(request, 'errors.scheduleDeadlinePassed');
    }
    let cambio = Match.query().findById(matchId).where({ status: 'scheduled' }).patch({ scheduledAt, venueId });
    // Si alguien lo programó mientras tanto, esto ya sería un cambio y necesita aprobación.
    if (!esAdmin) cambio = cambio.whereNull('scheduledAt');
    if (!(await cambio)) throw createConflict(request, 'errors.matchNotSchedulable');
    await avisarProgramacion({ ...match, scheduledAt } as Match, userId);
    return h.response({ status: 'applied', scheduledAt, venueId });
  }

  const datos = { scheduledAt, venueId, reason: reason || null, requestedBy: userId, teamId: match.homeTeamId };
  const { id } = await MatchScheduleRequest.transaction(async (trx) => {
    const pendiente = await MatchScheduleRequest.query(trx).findOne({ matchId, status: 'pending' }).forUpdate();
    return pendiente
      ? MatchScheduleRequest.query(trx).patchAndFetchById(pendiente.id, datos)
      : MatchScheduleRequest.query(trx).insert({ ...datos, matchId, tournamentId: match.tournamentId, status: 'pending' });
  });
  await notificar(await administradoresDeTorneo(match.tournamentId), {
    type: 'schedule_change_request',
    title: `Cambio de programación: ${nombre(match)}`,
    body: `${match.homeTeam?.name} pide pasar el partido a ${cuando(scheduledAt)}.${reason ? ` Motivo: ${reason}` : ''}`,
    link: `${appUrl()}/tournaments/${match.tournamentId}`,
    metadata: { requestId: id, matchId, tournamentId: match.tournamentId },
  });
  return h.response({ id, status: 'pending' }).code(202);
};

const listRequests = async (request: Request) => {
  const { userId } = request.auth.credentials as { userId: string };
  const { id: tournamentId } = request.params as { id: string };
  await ensureTournamentAdmin(userId, tournamentId);
  return MatchScheduleRequest.query()
    .where({ tournamentId, status: 'pending' })
    .withGraphFetched('[match.[homeTeam, awayTeam, venue], venue, requester]')
    .modifyGraph('match', (qb) => qb.select('id', 'round', 'scheduledAt', 'venueId', 'homeTeamId', 'awayTeamId'))
    .modifyGraph('[match.[homeTeam, awayTeam], requester]', (qb) => qb.select('id', 'name'))
    .orderBy('createdAt');
};

const decide = (status: 'approved' | 'rejected') => async (request: Request) => {
  const { userId } = request.auth.credentials as { userId: string };
  const { id } = request.params as { id: string };
  const req = await MatchScheduleRequest.query().findById(id);
  if (!req) throw createNotFound(request, 'errors.scheduleRequestNotFound');
  await ensureTournamentAdmin(userId, req.tournamentId);

  await MatchScheduleRequest.transaction(async (trx) => {
    // Bloquea la solicitud: así no se decide dos veces ni se aprueba una fecha que el encargado está cambiando.
    const actual = await MatchScheduleRequest.query(trx).findById(id).forUpdate();
    if (actual?.status !== 'pending') throw createBadRequest(request, 'errors.requestAlreadyDecided');
    await MatchScheduleRequest.query(trx).findById(id).patch({ status, decidedAt: new Date().toISOString(), decidedBy: userId });
    if (status === 'rejected') return;
    const cambiados = await Match.query(trx)
      .findById(actual.matchId)
      .where({ status: 'scheduled' })
      .patch({ scheduledAt: actual.scheduledAt as string, venueId: actual.venueId });
    if (!cambiados) throw createBadRequest(request, 'errors.matchNotSchedulable');
  });

  const match = (await conEquipos(req.matchId)) as Match;
  if (req.requestedBy) {
    await notificar([req.requestedBy], {
      type: `schedule_change_request_${status}`,
      title: `Cambio de programación ${status === 'approved' ? 'aprobado' : 'rechazado'}: ${nombre(match)}`,
      body: match.scheduledAt ? `El partido queda para ${cuando(match.scheduledAt)}.` : `Jornada ${match.round}.`,
      link: `${appUrl()}/teams/${req.teamId}`,
      metadata: { requestId: id, matchId: req.matchId, tournamentId: req.tournamentId },
    });
  }
  if (status === 'approved') await avisarProgramacion(match, req.requestedBy ?? userId);
  return { id, status };
};

/** Partidos de un equipo con la fecha límite de su jornada y el cambio que tengan pendiente. */
const teamSchedule = async (request: Request) => {
  const { userId } = request.auth.credentials as { userId: string };
  const { id: teamId } = request.params as { id: string };
  await ensureTeamAccess(userId, teamId);
  const matches = await Match.query()
    .select('id', 'tournamentId', 'round', 'scheduledAt', 'status', 'homeTeamId', 'awayTeamId', 'homeScore', 'awayScore', 'venueId')
    .where((qb) => qb.where({ homeTeamId: teamId }).orWhere({ awayTeamId: teamId }))
    .withGraphFetched('[tournament, homeTeam, awayTeam, venue]')
    .modifyGraph('tournament', (qb) => qb.select('id', 'name', 'slug', 'isSingleVenue', 'venueName'))
    .modifyGraph('[homeTeam, awayTeam]', (qb) => qb.select('id', 'name', 'logoUrl'))
    .orderBy('round');
  const [limites, pendientes] = await Promise.all([
    ScheduleDeadline.query().whereIn('tournamentId', [...new Set(matches.map((m) => m.tournamentId))]),
    MatchScheduleRequest.query()
      .select('id', 'matchId', 'scheduledAt', 'venueId', 'reason')
      .where({ status: 'pending' })
      .whereIn('matchId', matches.map((m) => m.id)),
  ]);
  return matches.map((m) => ({
    ...m.toJSON(),
    deadlineAt: limites.find((l) => l.tournamentId === m.tournamentId && l.round === m.round)?.deadlineAt ?? null,
    pendingRequest: pendientes.find((p) => p.matchId === m.id) ?? null,
  }));
};

export const scheduleRoutes: Plugin<void> = {
  name: 'scheduleRoutes',
  register: (server: Server) => {
    const opciones = (description: string, validate: object = { params: uuidParam }) => ({
      auth: { mode: 'required' as const },
      tags: ['api', 'schedule'],
      description,
      validate,
    });
    const jornada = Joi.object({ id: Joi.string().uuid().required(), round: Joi.number().integer().min(0).required() });
    server.route([
      { method: 'GET', path: '/tournaments/{id}/schedule-deadlines', options: opciones('Scheduling deadline of each round'), handler: listDeadlines },
      {
        method: 'PUT',
        path: '/tournaments/{id}/schedule-deadlines/{round}',
        options: opciones('Set or remove the scheduling deadline of a round (tournament admin)', { params: jornada, payload: scheduleDeadlinePayload }),
        handler: saveDeadline,
      },
      {
        method: 'PATCH',
        path: '/matches/{id}/schedule',
        options: opciones('Schedule a match (home team manager); if it already has a date, requests the change', {
          params: uuidParam,
          payload: matchSchedulePayload,
        }),
        handler: scheduleMatch,
      },
      { method: 'GET', path: '/tournaments/{id}/schedule-requests', options: opciones('Pending schedule changes (tournament admin)'), handler: listRequests },
      { method: 'POST', path: '/schedule-requests/{id}/approve', options: opciones('Approve a schedule change'), handler: decide('approved') },
      { method: 'POST', path: '/schedule-requests/{id}/reject', options: opciones('Reject a schedule change'), handler: decide('rejected') },
      { method: 'GET', path: '/teams/{id}/schedule', options: opciones('Matches of a team with deadlines and pending changes'), handler: teamSchedule },
    ]);
  },
};
