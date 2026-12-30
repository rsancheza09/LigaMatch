import { createForbidden, createNotFound } from '../errors';
import {
  Notification,
  Role,
  Team,
  TeamMember,
  TournamentAdmin,
  TournamentReferee,
  TournamentTeam,
  User,
  UserRole,
} from '../models';
import { tieneRol } from './requireRole';

/**
 * Permisos por perfil. El Super Admin (system_admin) puede todo; el Admin, solo en los torneos que
 * administra; el Encargado, en sus equipos; y Arbitraje, solo lectura en los torneos asignados.
 */

export const esSuperAdmin = (userId: string): Promise<boolean> => tieneRol(userId, 'system_admin');

export async function isTournamentAdmin(userId: string, tournamentId: string): Promise<boolean> {
  if (await TournamentAdmin.query().findOne({ userId, tournamentId })) return true;
  return esSuperAdmin(userId);
}

export async function ensureTournamentAdmin(userId: string, tournamentId: string): Promise<void> {
  if (!(await isTournamentAdmin(userId, tournamentId))) {
    throw createForbidden(undefined, 'errors.mustBeTournamentAdmin');
  }
}

/** Puede ver un torneo privado: administradores, arbitraje asignado y encargados de sus equipos. */
export async function hasTournamentAccess(userId: string | undefined, tournamentId: string): Promise<boolean> {
  if (!userId) return false;
  if (await isTournamentAdmin(userId, tournamentId)) return true;
  if (await TournamentReferee.query().findOne({ userId, tournamentId })) return true;
  return !!(await TeamMember.query()
    .where({ userId })
    .whereIn('teamId', TournamentTeam.query().where({ tournamentId }).select('teamId'))
    .first());
}

export async function ensureTeamAccess(userId: string, teamId: string, requireAdmin = false): Promise<Team> {
  const team = await Team.query().findById(teamId);
  if (!team) throw createNotFound(undefined, 'errors.teamNotFound');

  const member = await TeamMember.query().findOne({ teamId, userId });
  if (member && (member.isAdmin || !requireAdmin)) return team;

  const tournamentIds = (await TournamentTeam.query().where({ teamId }).select('tournamentId')).map((tt) => tt.tournamentId);
  const admin = await TournamentAdmin.query()
    .where({ userId })
    .whereIn('tournamentId', [...tournamentIds, team.tournamentId])
    .first();
  if (admin || (await esSuperAdmin(userId))) return team;
  throw createForbidden(undefined, member ? 'errors.teamAdminOrTournamentAdmin' : 'errors.accessDenied');
}

export async function asegurarRol(userId: string, name: string): Promise<void> {
  const role = await Role.query().findOne({ name });
  if (!role) return;
  if (!(await UserRole.query().findOne({ userId, roleId: role.id }))) {
    await UserRole.query().insert({ userId, roleId: role.id });
  }
}

/** Quienes deciden las solicitudes de un torneo: sus administradores y los super admin. */
export async function administradoresDeTorneo(tournamentId: string): Promise<string[]> {
  const admins = await TournamentAdmin.query().where({ tournamentId }).select('userId');
  const supers = await UserRole.query()
    .whereIn('roleId', Role.query().where({ name: 'system_admin' }).select('id'))
    .select('userId');
  return [...new Set([...admins, ...supers].map((r) => r.userId))];
}

export async function encargadosDeEquipos(teamIds: string[]): Promise<string[]> {
  const members = await TeamMember.query().whereIn('teamId', teamIds).where({ isAdmin: true }).select('userId');
  return [...new Set(members.map((m) => m.userId))];
}

export const appUrl = (): string => process.env.APP_URL || 'http://localhost:3000';

type Aviso = { type: string; title: string; body: string; link: string; metadata?: Record<string, unknown> };

/** Avisos en la campana. Si fallan no deben tumbar la acción que ya se guardó. */
export async function notificar(userIds: string[], aviso: Aviso): Promise<void> {
  try {
    const activos = await User.query().whereIn('id', [...new Set(userIds)]).where({ isActive: true }).select('id');
    if (activos.length) await Notification.query().insert(activos.map(({ id }) => ({ userId: id, ...aviso })));
  } catch (err) {
    console.error('[notifications] No se pudo crear el aviso:', err);
  }
}
