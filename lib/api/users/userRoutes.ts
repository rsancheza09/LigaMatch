import type { Plugin, Request, ResponseToolkit, Server } from '@hapi/hapi';
import bcrypt from 'bcrypt';
import type { Transaction } from 'objection';
import { createBadRequest, createConflict, createNotFound } from '../errors';
import { Match, Role, Team, TeamMember, Tournament, TournamentAdmin, TournamentReferee, User, UserRole } from '../models';
import { userCreatePayload, userUpdatePayload, uuidParam } from '../schemas';
import { validatePassword } from '../utils/passwordValidation';
import { requireRole, tieneRol } from '../utils/requireRole';
import { generateToken } from '../auth/authPlugin';

/** Perfiles que se administran aquí. system_admin no se da ni se quita desde la app. */
type Perfil = 'tournament_admin' | 'team_admin' | 'referee';

type Asignaciones = {
  roleNames?: Perfil[];
  adminTournamentIds?: string[];
  refereeTournamentIds?: string[];
  teamIds?: string[];
};

const agrupar = <T extends { userId: string }>(filas: T[], valor: (fila: T) => string): Map<string, string[]> => {
  const mapa = new Map<string, string[]>();
  for (const f of filas) mapa.set(f.userId, [...(mapa.get(f.userId) ?? []), valor(f)]);
  return mapa;
};

async function usuariosConPerfiles(ids?: string[], trx?: Transaction) {
  let q = User.query(trx).select('id', 'email', 'name', 'isActive', 'createdAt').orderBy('createdAt', 'desc');
  if (ids) q = q.whereIn('id', ids);
  const [users, roles, userRoles, admins, referees, members] = await Promise.all([
    q,
    Role.query(trx),
    UserRole.query(trx),
    TournamentAdmin.query(trx),
    TournamentReferee.query(trx),
    TeamMember.query(trx).where({ isAdmin: true }),
  ]);
  const nombreRol = new Map(roles.map((r) => [r.id, r.name]));
  const porUsuario = {
    roles: agrupar(userRoles, (r) => nombreRol.get(r.roleId) ?? ''),
    admin: agrupar(admins, (a) => a.tournamentId),
    referee: agrupar(referees, (r) => r.tournamentId),
    teams: agrupar(members, (m) => m.teamId),
  };
  return users.map((u) => {
    const adminTournamentIds = porUsuario.admin.get(u.id) ?? [];
    const refereeTournamentIds = porUsuario.referee.get(u.id) ?? [];
    const teamIds = porUsuario.teams.get(u.id) ?? [];
    // Hay cuentas anteriores con asignaciones pero sin el rol: el perfil también sale de lo que tienen asignado.
    const nombres = new Set(porUsuario.roles.get(u.id) ?? []);
    if (adminTournamentIds.length && !nombres.has('system_admin')) nombres.add('tournament_admin');
    if (refereeTournamentIds.length) nombres.add('referee');
    if (teamIds.length) nombres.add('team_admin');
    return { ...u.toJSON(), roles: [...nombres], adminTournamentIds, refereeTournamentIds, teamIds };
  });
}

/** Deja los perfiles y asignaciones exactamente como se piden; quitar un perfil quita también sus asignaciones. */
async function guardarPerfiles(request: Request, userId: string, pedido: Asignaciones, trx: Transaction): Promise<void> {
  const [actual] = await usuariosConPerfiles([userId], trx);
  const esSuper = actual.roles.includes('system_admin');
  const roleNames = pedido.roleNames ?? actual.roles.filter((r) => r !== 'system_admin');
  // El super admin creador queda como administrador de sus torneos sin tener el perfil de Admin: no se le quitan.
  const adminIds = roleNames.includes('tournament_admin')
    ? (pedido.adminTournamentIds ?? actual.adminTournamentIds)
    : esSuper
      ? actual.adminTournamentIds
      : [];
  const refereeIds = roleNames.includes('referee') ? (pedido.refereeTournamentIds ?? actual.refereeTournamentIds) : [];
  const teamIds = roleNames.includes('team_admin') ? (pedido.teamIds ?? actual.teamIds) : [];

  const torneos = [...new Set([...adminIds, ...refereeIds])];
  if ((await Tournament.query(trx).whereIn('id', torneos).resultSize()) !== torneos.length) {
    throw createBadRequest(request, 'errors.someTournamentsNotFound');
  }
  if ((await Team.query(trx).whereIn('id', teamIds).resultSize()) !== teamIds.length) {
    throw createBadRequest(request, 'errors.someTeamsNotFound');
  }

  const roles = await Role.query(trx).whereIn('name', ['tournament_admin', 'team_admin', 'referee']);
  await UserRole.query(trx).where({ userId }).whereIn('roleId', roles.map((r) => r.id)).delete();
  const nuevos = roles.filter((r) => roleNames.includes(r.name));
  if (nuevos.length) await UserRole.query(trx).insert(nuevos.map((r) => ({ userId, roleId: r.id })));

  const faltan = (pedidos: string[], actuales: string[]) => pedidos.filter((id) => !actuales.includes(id));

  await TournamentAdmin.query(trx).where({ userId }).whereNotIn('tournamentId', adminIds).delete();
  const nuevosAdmin = faltan(adminIds, actual.adminTournamentIds);
  if (nuevosAdmin.length) await TournamentAdmin.query(trx).insert(nuevosAdmin.map((tournamentId) => ({ userId, tournamentId })));

  await TournamentReferee.query(trx).where({ userId }).whereNotIn('tournamentId', refereeIds).delete();
  await Match.query(trx).where({ refereeId: userId }).whereNotIn('tournamentId', refereeIds).whereNot('status', 'played').patch({ refereeId: null });
  const nuevosArbitro = faltan(refereeIds, actual.refereeTournamentIds);
  if (nuevosArbitro.length) await TournamentReferee.query(trx).insert(nuevosArbitro.map((tournamentId) => ({ userId, tournamentId })));

  const quitados = faltan(actual.teamIds, teamIds);
  await TeamMember.query(trx).where({ userId }).whereIn('teamId', quitados).delete();
  await Team.query(trx).whereIn('id', quitados).whereRaw('lower(owner_email) = ?', [actual.email.toLowerCase()]).patch({ ownerEmail: null as never });
  const nuevosEquipos = faltan(teamIds, actual.teamIds);
  if (nuevosEquipos.length) {
    await TeamMember.query(trx).insert(nuevosEquipos.map((teamId) => ({ userId, teamId, isAdmin: true }))).onConflict(['teamId', 'userId']).merge(['isAdmin']);
  }
}

const list = async (request: Request) => {
  await requireRole(request, 'system_admin');
  return usuariosConPerfiles();
};

/** Torneos y equipos para elegir al asignar perfiles. */
const listOptions = async (request: Request) => {
  await requireRole(request, 'system_admin');
  const [tournaments, teams] = await Promise.all([
    Tournament.query().select('id', 'name').orderBy('name'),
    Team.query().select('id', 'name', 'tournamentId').orderBy('name'),
  ]);
  return { tournaments, teams };
};

const create = async (request: Request, h: ResponseToolkit) => {
  await requireRole(request, 'system_admin');
  const { email, password, name, ...asignaciones } = request.payload as { email: string; password: string; name?: string } & Asignaciones;
  if (!validatePassword(password).isValid) throw createBadRequest(request, 'errors.passwordRequirements');
  if (await User.query().findOne({ email: email.toLowerCase() })) throw createConflict(request, 'errors.emailAlreadyRegistered');

  const passwordHash = await bcrypt.hash(password, 12);
  const id = await User.transaction(async (trx) => {
    const user = await User.query(trx).insert({ email: email.toLowerCase(), passwordHash, name: name || undefined });
    await guardarPerfiles(request, user.id, asignaciones, trx);
    return user.id;
  });
  return h.response((await usuariosConPerfiles([id]))[0]).code(201);
};

const update = async (request: Request) => {
  await requireRole(request, 'system_admin');
  const { userId } = request.auth.credentials as { userId: string };
  const { id } = request.params as { id: string };
  const { name, password, isActive, ...asignaciones } = request.payload as { name?: string; password?: string; isActive?: boolean } & Asignaciones;
  if (!(await User.query().findById(id))) throw createNotFound(request, 'errors.userNotFound');
  if (isActive === false && id === userId) throw createBadRequest(request, 'errors.cannotDisableYourself');
  if (password !== undefined && !validatePassword(password).isValid) throw createBadRequest(request, 'errors.passwordRequirements');

  const cambios: Partial<Pick<User, 'passwordHash' | 'isActive'>> & { name?: string } = {};
  if (name !== undefined) cambios.name = name;
  if (isActive !== undefined) cambios.isActive = isActive;
  if (password !== undefined) cambios.passwordHash = await bcrypt.hash(password, 12);
  await User.transaction(async (trx) => {
    if (Object.keys(cambios).length) await User.query(trx).findById(id).patch(cambios);
    if (Object.keys(asignaciones).length) await guardarPerfiles(request, id, asignaciones, trx);
  });
  return (await usuariosConPerfiles([id]))[0];
};

/** Sesión corta para que el super admin use la app con el perfil de otra cuenta. */
const viewAs = async (request: Request) => {
  await requireRole(request, 'system_admin');
  const { userId } = request.auth.credentials as { userId: string };
  const { id } = request.params as { id: string };
  const user = await User.query().findById(id);
  if (!user) throw createNotFound(request, 'errors.userNotFound');
  if (!user.isActive || (await tieneRol(id, 'system_admin'))) throw createBadRequest(request, 'errors.cannotViewAs');
  console.info(`[ver-como] ${userId} -> ${id}`);
  const [{ roles }] = await usuariosConPerfiles([id]);
  return {
    token: await generateToken(user.id, user.email, userId),
    user: { id: user.id, email: user.email, name: user.name, plan: user.plan || 'free', roles, isSuperAdmin: false, viewingAs: true },
  };
};

export const userRoutes: Plugin<void> = {
  name: 'userRoutes',
  register: (server: Server) => {
    const opciones = (description: string, validate = {}) => ({
      auth: { mode: 'required' as const },
      tags: ['api', 'users'],
      description,
      notes: 'Requires system_admin role.',
      validate,
    });
    server.route([
      { method: 'GET', path: '/users', options: opciones('List all users with their profiles'), handler: list },
      { method: 'GET', path: '/users/options', options: opciones('Tournaments and teams that can be assigned'), handler: listOptions },
      { method: 'POST', path: '/users/{id}/view-as', options: opciones('Short session as another user', { params: uuidParam }), handler: viewAs },
      { method: 'POST', path: '/users', options: opciones('Create a user', { payload: userCreatePayload }), handler: create },
      {
        method: 'PATCH',
        path: '/users/{id}',
        options: opciones('Update profiles, password or status of a user', { params: uuidParam, payload: userUpdatePayload }),
        handler: update,
      },
    ]);
  },
};
