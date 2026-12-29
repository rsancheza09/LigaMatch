import type { Plugin, Request, ResponseToolkit, Server } from '@hapi/hapi';
import Joi from 'joi';
import { createBadRequest, createForbidden, createNotFound } from '../errors';
import { Team, TeamMember, TeamSanction, Tournament, TournamentTeam } from '../models';
import { sanctionCreatePayload, sanctionUpdatePayload, uuidParam } from '../schemas';
import { appUrl, encargadosDeEquipos, ensureTournamentAdmin, hasTournamentAccess, isTournamentAdmin, notificar } from '../utils/permisos';

type DatosSancion = Pick<TeamSanction, 'teamId' | 'reason' | 'sanctionDate' | 'isPublic'> & { amount?: number | null };

/** La fecha sale como texto YYYY-MM-DD para que no se corra de día según la zona horaria del servidor. */
const sanciones = () =>
  TeamSanction.query()
    .select('id', 'tournamentId', 'teamId', 'reason', 'amount', 'isPublic', 'createdAt')
    .select(TeamSanction.raw("to_char(sanction_date, 'YYYY-MM-DD')").as('sanctionDate'))
    .withGraphFetched('team')
    .modifyGraph('team', (qb) => qb.select('id', 'name', 'logoUrl'));

/** Sin sesión no hay sanciones, ni siquiera las públicas: la página abierta del torneo no debe mencionarlas. */
const list = async (request: Request) => {
  const { id: tournamentId } = request.params as { id: string };
  const { userId } = request.auth.credentials as { userId: string };
  const tournament = await Tournament.query().findById(tournamentId);
  if (!tournament) throw createNotFound(request, 'errors.tournamentNotFound');
  if (!tournament.isPublic && !(await hasTournamentAccess(userId, tournamentId))) {
    throw createForbidden(request, 'errors.accessDenied');
  }

  const query = sanciones().where({ tournamentId }).orderBy([{ column: 'sanctionDate', order: 'desc' }, { column: 'createdAt', order: 'desc' }]);
  if (await isTournamentAdmin(userId, tournamentId)) return query;
  // Las privadas solo las ve, además de los administradores, el encargado del equipo sancionado.
  return query.where((qb) => {
    qb.where({ isPublic: true }).orWhereIn('teamId', TeamMember.query().where({ userId, isAdmin: true }).select('teamId'));
  });
};

const create = async (request: Request, h: ResponseToolkit) => {
  const { userId } = request.auth.credentials as { userId: string };
  const { id: tournamentId } = request.params as { id: string };
  const payload = request.payload as DatosSancion;
  const tournament = await Tournament.query().findById(tournamentId);
  if (!tournament) throw createNotFound(request, 'errors.tournamentNotFound');
  await ensureTournamentAdmin(userId, tournamentId);
  if (!(await TournamentTeam.query().findOne({ tournamentId, teamId: payload.teamId }))) {
    throw createBadRequest(request, 'errors.teamDoesNotParticipate');
  }

  const { id } = await TeamSanction.query().insert({ ...payload, tournamentId, createdBy: userId });
  const team = await Team.query().findById(payload.teamId);
  await notificar(await encargadosDeEquipos([payload.teamId]), {
    type: 'team_sanction',
    title: `Sanción a ${team?.name} en ${tournament.name}`,
    body: payload.reason,
    link: `${appUrl()}/tournaments/${tournament.id}`,
    metadata: { tournamentId, teamId: payload.teamId, sanctionId: id },
  });
  return h.response(await sanciones().findById(id)).code(201);
};

const buscar = async (request: Request): Promise<TeamSanction> => {
  const { userId } = request.auth.credentials as { userId: string };
  const { id: tournamentId, sanctionId } = request.params as { id: string; sanctionId: string };
  await ensureTournamentAdmin(userId, tournamentId);
  const sancion = await TeamSanction.query().findOne({ id: sanctionId, tournamentId });
  if (!sancion) throw createNotFound(request, 'errors.sanctionNotFound');
  return sancion;
};

const update = async (request: Request) => {
  const { id } = await buscar(request);
  await TeamSanction.query().findById(id).patch(request.payload as Partial<DatosSancion>);
  return sanciones().findById(id);
};

const remove = async (request: Request, h: ResponseToolkit) => {
  const { id } = await buscar(request);
  await TeamSanction.query().deleteById(id);
  return h.response().code(204);
};

export const sanctionRoutes: Plugin<void> = {
  name: 'sanctionRoutes',
  register: (server: Server) => {
    const params = Joi.object({ id: Joi.string().uuid().required(), sanctionId: Joi.string().uuid().required() });
    const opciones = (description: string, validate: object) => ({
      auth: { mode: 'required' as const },
      tags: ['api', 'sanctions'],
      description,
      validate,
    });
    server.route([
      {
        method: 'GET',
        path: '/tournaments/{id}/sanctions',
        options: opciones('List team sanctions; private ones only for admins and the sanctioned team', { params: uuidParam }),
        handler: list,
      },
      {
        method: 'POST',
        path: '/tournaments/{id}/sanctions',
        options: opciones('Sanction a team (tournament admin)', { params: uuidParam, payload: sanctionCreatePayload }),
        handler: create,
      },
      {
        method: 'PATCH',
        path: '/tournaments/{id}/sanctions/{sanctionId}',
        options: opciones('Update a sanction (tournament admin)', { params, payload: sanctionUpdatePayload }),
        handler: update,
      },
      {
        method: 'DELETE',
        path: '/tournaments/{id}/sanctions/{sanctionId}',
        options: opciones('Delete a sanction (tournament admin)', { params }),
        handler: remove,
      },
    ]);
  },
};
