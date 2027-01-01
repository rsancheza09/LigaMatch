import { apiRequest } from './client';
import type { AuthResponse } from './auth';
import type { Match, MatchTeam, MatchVenue } from './matches';

const enviar = <T>(method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', ruta: string, datos?: unknown): Promise<T> =>
  apiRequest<T>(ruta, { method, ...(datos !== undefined && { body: JSON.stringify(datos) }) });

// --- Usuarios (super admin) ---
export type Perfil = 'tournament_admin' | 'team_admin' | 'referee';

export type Usuario = {
  id: string;
  email: string;
  name?: string | null;
  isActive: boolean;
  createdAt: string;
  roles: string[];
  adminTournamentIds: string[];
  refereeTournamentIds: string[];
  teamIds: string[];
};

export type DatosUsuario = {
  name?: string;
  password?: string;
  isActive?: boolean;
  roleNames?: Perfil[];
  adminTournamentIds?: string[];
  refereeTournamentIds?: string[];
  teamIds?: string[];
};

export type OpcionesUsuario = {
  tournaments: Array<{ id: string; name: string }>;
  teams: Array<{ id: string; name: string; tournamentId: string }>;
};

export const listUsers = () => apiRequest<Usuario[]>('/users');
export const getUserOptions = () => apiRequest<OpcionesUsuario>('/users/options');
export const createUser = (datos: DatosUsuario & { email: string }) => enviar<Usuario>('POST', '/users', datos);
export const updateUser = (id: string, datos: DatosUsuario) => enviar<Usuario>('PATCH', `/users/${id}`, datos);

export const viewAsUser = (id: string) => enviar<AuthResponse>('POST', `/users/${id}/view-as`);

// --- Datos de prueba (super admin) ---
export type DatosPrueba = {
  /** separate: está en su propio torneo de prueba y no en uno que ya existía. */
  tournament: { id: string; name: string; slug: string; separate: boolean } | null;
  accounts: Array<{ id: string; name: string; role: Perfil }>;
};
export const getDemo = () => apiRequest<DatosPrueba>('/demo');
/** Sin torneo, se crea uno de prueba aparte. */
export const resetDemo = (tournamentId?: string) => enviar<DatosPrueba>('POST', '/demo', { tournamentId });
export const deleteDemo = () => enviar<void>('DELETE', '/demo');

// --- Filiales de LDA (super admin) ---
export type Filial = { key: string; name: string };
export type EquipoFilial = {
  id: string;
  name: string;
  birthYears: number[];
  playerCount: number;
  registrations: Array<{ teamId: string; tournamentId: string; tournamentName: string }>;
};
export type JugadorFilial = { id: string; name: string; birthDate: string | null; hasIdDocument: boolean };
export type CargaFilial = {
  teamId: string;
  teamName: string;
  created: boolean;
  added: number;
  updated: number;
  /** Ya están en otro equipo del torneo: no se agregaron. */
  skipped: string[];
  /** Siguen en el torneo, pero ya no en el equipo de la filial. */
  missing: string[];
};
export const listAffiliates = () => apiRequest<Filial[]>('/affiliates');
export const listAffiliateTeams = (key: string) => apiRequest<EquipoFilial[]>(`/affiliates/${key}/teams`);
export const listAffiliatePlayers = (key: string, teamId: string) =>
  apiRequest<JugadorFilial[]>(`/affiliates/${key}/teams/${teamId}/players`);
export const registerAffiliateTeam = (key: string, teamId: string, tournamentId: string) =>
  enviar<CargaFilial>('PUT', `/affiliates/${key}/teams/${teamId}/tournaments/${tournamentId}`);

// --- Administradores y arbitraje de un torneo ---
export type Persona = { id: string; name?: string | null; email: string; isActive?: boolean };
export type PersonasTorneo = { admins: Persona[]; referees: Persona[] };
export type TipoPersona = keyof PersonasTorneo;

export const getTournamentStaff = (id: string) => apiRequest<PersonasTorneo>(`/tournaments/${id}/staff`);
export const addTournamentStaff = (id: string, tipo: TipoPersona, email: string) =>
  enviar<PersonasTorneo>('POST', `/tournaments/${id}/${tipo}`, { email });
export const removeTournamentStaff = (id: string, tipo: TipoPersona, userId: string) =>
  enviar<PersonasTorneo>('DELETE', `/tournaments/${id}/${tipo}/${userId}`);

export type PartidoArbitraje = Match & {
  tournament?: { id: string; name: string; slug: string; isSingleVenue?: boolean; venueName?: string | null };
};
export const getRefereeMatches = () => apiRequest<PartidoArbitraje[]>('/referee/matches');

// --- Encargados de un equipo ---
export const addTeamManager = (teamId: string, email: string) => enviar<Persona[]>('POST', `/teams/${teamId}/managers`, { email });
export const removeTeamManager = (teamId: string, userId: string) => enviar<Persona[]>('DELETE', `/teams/${teamId}/managers/${userId}`);

// --- Sanciones ---
export type Sancion = {
  id: string;
  teamId: string;
  reason: string;
  amount: number | string | null;
  /** YYYY-MM-DD */
  sanctionDate: string;
  isPublic: boolean;
  team?: MatchTeam;
};
export type DatosSancion = Pick<Sancion, 'teamId' | 'reason' | 'sanctionDate' | 'isPublic'> & { amount: number | null };

export const listSanctions = (tournamentId: string) => apiRequest<Sancion[]>(`/tournaments/${tournamentId}/sanctions`);
export const createSanction = (tournamentId: string, datos: DatosSancion) =>
  enviar<Sancion>('POST', `/tournaments/${tournamentId}/sanctions`, datos);
export const updateSanction = (tournamentId: string, id: string, datos: Partial<Omit<DatosSancion, 'teamId'>>) =>
  enviar<Sancion>('PATCH', `/tournaments/${tournamentId}/sanctions/${id}`, datos);
export const deleteSanction = (tournamentId: string, id: string) =>
  enviar<void>('DELETE', `/tournaments/${tournamentId}/sanctions/${id}`);

// --- Programación ---
export type LimiteJornada = { round: number; deadlineAt: string };
export type SolicitudProgramacion = {
  id: string;
  matchId: string;
  scheduledAt: string;
  reason?: string | null;
  venue?: MatchVenue | null;
  requester?: { id: string; name?: string | null } | null;
  match?: Pick<Match, 'id' | 'round' | 'scheduledAt' | 'homeTeam' | 'awayTeam' | 'venue'>;
};
export type PartidoEquipo = PartidoArbitraje & {
  deadlineAt: string | null;
  pendingRequest: { id: string; scheduledAt: string; reason?: string | null } | null;
};

export const listDeadlines = (tournamentId: string) => apiRequest<LimiteJornada[]>(`/tournaments/${tournamentId}/schedule-deadlines`);
export const saveDeadline = (tournamentId: string, round: number, deadlineAt: string | null) =>
  enviar<LimiteJornada[]>('PUT', `/tournaments/${tournamentId}/schedule-deadlines/${round}`, { deadlineAt });
export const listScheduleRequests = (tournamentId: string) =>
  apiRequest<SolicitudProgramacion[]>(`/tournaments/${tournamentId}/schedule-requests`);
export const decideScheduleRequest = (id: string, decision: 'approve' | 'reject') =>
  enviar<{ id: string }>('POST', `/schedule-requests/${id}/${decision}`);
export const getTeamSchedule = (teamId: string) => apiRequest<PartidoEquipo[]>(`/teams/${teamId}/schedule`);
export const scheduleMatch = (matchId: string, datos: { scheduledAt: string; venueId?: string | null; reason?: string }) =>
  enviar<{ status: 'applied' | 'pending' }>('PATCH', `/matches/${matchId}/schedule`, datos);
