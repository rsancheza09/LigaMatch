import { randomUUID } from 'node:crypto';
import type { Plugin, Request, ResponseToolkit, Server } from '@hapi/hapi';
import bcrypt from 'bcrypt';
import type { Transaction } from 'objection';
import { createConflict } from '../errors';
import {
  Match,
  MatchScheduleRequest,
  Player,
  PlayerChangeRequest,
  Role,
  ScheduleDeadline,
  Team,
  TeamMember,
  TeamSanction,
  TeamTechnicalStaff,
  TeamUniform,
  TeamVenue,
  Tournament,
  TournamentAdmin,
  TournamentReferee,
  TournamentTeam,
  User,
  UserRole,
} from '../models';
import type { MatchEvent } from '../models/Match';
import { requireRole } from '../utils/requireRole';

/**
 * Torneo y cuentas de prueba para que el super admin recorra cada perfil con "Ver como".
 * Todo se reconoce por estos ids fijos, nunca por nombre o correo: así borrar no puede tocar datos reales.
 */
const id = (n: number): string => `de300000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TORNEO = id(1);
const CUENTAS = [
  { id: id(11), role: 'tournament_admin', name: 'Admin de prueba', email: 'admin@prueba.invalid' },
  { id: id(12), role: 'team_admin', name: 'Encargado de prueba', email: 'encargado@prueba.invalid' },
  { id: id(13), role: 'referee', name: 'Árbitro de prueba', email: 'arbitro@prueba.invalid' },
] as const;
const [ADMIN, ENCARGADO, ARBITRO] = CUENTAS.map((c) => c.id);
const IDS_CUENTAS = CUENTAS.map((c) => c.id as string);

const EQUIPOS = [
  { name: 'Halcones de Prueba', cancha: 'Cancha Los Halcones', colores: ['Rojo', 'Negro', 'Rojo'] },
  { name: 'Tigres de Prueba', cancha: 'Cancha La Sabana', colores: ['Amarillo', 'Azul', 'Amarillo'] },
  { name: 'Delfines de Prueba', cancha: 'Cancha El Puerto', colores: ['Celeste', 'Blanco', 'Celeste'] },
  { name: 'Lobos de Prueba', cancha: 'Cancha La Montaña', colores: ['Verde', 'Blanco', 'Verde'] },
].map((e, i) => ({ ...e, id: id(101 + i), sede: id(201 + i) }));
/** El encargado de prueba lleva el primer equipo. */
const [MI_EQUIPO, , RIVAL] = EQUIPOS;

const NOMBRES = ['Mateo', 'Luis', 'Diego', 'Andrés', 'Kevin', 'José', 'Bryan', 'Daniel', 'Esteban', 'Fabián', 'Gabriel'];
const APELLIDOS = ['Mora', 'Rojas', 'Vargas', 'Solano', 'Castro', 'Jiménez', 'Araya', 'Quesada', 'Campos', 'Alfaro', 'Brenes'];
const jugadorId = (equipo: number, n: number): string => id(1000 + equipo * 100 + n);
const nombreJugador = (equipo: number, n: number) => ({
  firstName: NOMBRES[n],
  lastName: APELLIDOS[(n + equipo * 3) % APELLIDOS.length],
});

/** [jornada, local, visita]: todos contra todos a dos vueltas, con índices de EQUIPOS. */
const CALENDARIO: Array<[number, number, number]> = [
  [1, 0, 1], [1, 2, 3],
  [2, 2, 0], [2, 3, 1],
  [3, 0, 3], [3, 1, 2],
  [4, 0, 2], [4, 1, 3],
  [5, 1, 0], [5, 3, 2],
  [6, 3, 0], [6, 2, 1],
];
const JORNADAS_JUGADAS = 2;
/** Goles de los partidos jugados, como [lado, jugador]. */
const GOLES: Array<Array<['home' | 'away', number]>> = [
  [['home', 9], ['home', 9], ['away', 7]],
  [['home', 8], ['away', 10]],
  [['away', 9]],
  [['home', 10], ['home', 6], ['away', 7], ['away', 7]],
];

const DIA = 86_400_000;
/** Sábado de cada jornada en Costa Rica (UTC-6). La jornada 3 es la próxima. */
function sabado(jornada: number, hora: number, ahora = new Date()): Date {
  const cr = new Date(ahora.getTime() - 6 * 3_600_000);
  const faltan = (6 - cr.getUTCDay() + 7) % 7 || 7;
  const dias = cr.getUTCDate() + faltan + (jornada - 1 - JORNADAS_JUGADAS) * 7;
  return new Date(Date.UTC(cr.getUTCFullYear(), cr.getUTCMonth(), dias, hora + 6));
}
const soloFecha = (d: Date): string => d.toISOString().slice(0, 10);

async function estado(trx?: Transaction) {
  const [tournament, cuentas] = await Promise.all([
    Tournament.query(trx).findById(TORNEO).select('id', 'name', 'slug'),
    User.query(trx).whereIn('id', IDS_CUENTAS).select('id', 'name'),
  ]);
  const accounts = CUENTAS.flatMap((c) => cuentas.filter((u) => u.id === c.id).map((u) => ({ id: u.id, name: u.name, role: c.role })));
  return { tournament: tournament ?? null, accounts };
}

/** Borra solo lo de prueba. Si algo de prueba quedó dentro de un torneo real, no borra nada. */
async function borrar(request: Request, trx: Transaction): Promise<void> {
  const equipos = Team.query(trx).where({ tournamentId: TORNEO }).select('id');
  const usos = await Promise.all([
    TournamentTeam.query(trx).whereIn('teamId', equipos).whereNot({ tournamentId: TORNEO }).resultSize(),
    Match.query(trx)
      .whereNot({ tournamentId: TORNEO })
      .where((q) => q.whereIn('homeTeamId', equipos.clone()).orWhereIn('awayTeamId', equipos.clone()))
      .resultSize(),
    TournamentAdmin.query(trx).whereIn('userId', IDS_CUENTAS).whereNot({ tournamentId: TORNEO }).resultSize(),
    TournamentReferee.query(trx).whereIn('userId', IDS_CUENTAS).whereNot({ tournamentId: TORNEO }).resultSize(),
    TeamMember.query(trx).whereIn('userId', IDS_CUENTAS).whereNotIn('teamId', equipos.clone()).resultSize(),
    // Al borrar la cuenta se irían también las solicitudes que hizo en otros torneos.
    PlayerChangeRequest.query(trx).whereIn('requestedByUserId', IDS_CUENTAS).whereNot({ tournamentId: TORNEO }).resultSize(),
  ]);
  if (usos.some(Boolean)) throw createConflict(request, 'errors.demoInUse');
  await Tournament.query(trx).findById(TORNEO).delete();
  await User.query(trx).whereIn('id', IDS_CUENTAS).delete();
}

async function crear(superAdminId: string, trx: Transaction): Promise<void> {
  // Contraseña al azar que nadie conoce: a estas cuentas solo se entra con "Ver como".
  const passwordHash = await bcrypt.hash(randomUUID(), 10);
  await User.query(trx).insert(CUENTAS.map(({ id: cuenta, name, email }) => ({ id: cuenta, name, email, passwordHash })));
  const roles = await Role.query(trx);
  await UserRole.query(trx).insert(
    CUENTAS.map((c) => ({ userId: c.id, roleId: roles.find((r) => r.name === c.role)!.id }))
  );

  await Tournament.query(trx).insert({
    id: TORNEO,
    name: 'Torneo de prueba',
    slug: `torneo-de-prueba-${randomUUID().slice(0, 8)}`,
    description: 'Datos inventados para probar cada perfil. Se pueden borrar desde "Ver como".',
    sport: 'soccer',
    categoryType: 'none',
    location: 'Costa Rica',
    startDate: soloFecha(sabado(1, 9)),
    endDate: soloFecha(sabado(6, 9)),
    isPublic: false,
    createdBy: superAdminId,
  });
  await TournamentAdmin.query(trx).insert([superAdminId, ADMIN].map((userId) => ({ userId, tournamentId: TORNEO })));
  await TournamentReferee.query(trx).insert({ userId: ARBITRO, tournamentId: TORNEO });

  await Team.query(trx).insert(EQUIPOS.map((e) => ({ id: e.id, tournamentId: TORNEO, name: e.name, sport: 'soccer' })));
  await TournamentTeam.query(trx).insert(EQUIPOS.map((e) => ({ tournamentId: TORNEO, teamId: e.id })));
  await TeamMember.query(trx).insert({ teamId: MI_EQUIPO.id, userId: ENCARGADO, isAdmin: true });
  await TeamVenue.query(trx).insert(EQUIPOS.map((e) => ({ id: e.sede, teamId: e.id, name: e.cancha, isOfficial: true, sortOrder: 1 })));
  await TeamUniform.query(trx).insert(
    EQUIPOS.map((e) => ({ teamId: e.id, jerseyColor: e.colores[0], shortsColor: e.colores[1], socksColor: e.colores[2], sortOrder: 1 }))
  );
  await TeamTechnicalStaff.query(trx).insert(
    EQUIPOS.flatMap((e, i) => [
      { teamId: e.id, fullName: `Entrenador ${e.name}`, idDocumentNumber: `PRUEBA-T${i}1`, type: 'coach', coachLicense: 'Licencia C', sortOrder: 1 },
      { teamId: e.id, fullName: `Asistente ${e.name}`, idDocumentNumber: `PRUEBA-T${i}2`, type: 'assistant', sortOrder: 2 },
    ])
  );
  await Player.query(trx).insert(
    EQUIPOS.flatMap((e, i) =>
      NOMBRES.map((_, n) => {
        const { firstName, lastName } = nombreJugador(i, n);
        return {
          id: jugadorId(i, n),
          teamId: e.id,
          name: `${firstName} ${lastName}`,
          firstName,
          lastName,
          birthYear: 1998 + (n % 6),
          idDocumentNumber: `PRUEBA-${i}${String(n).padStart(2, '0')}`,
          sortOrder: n + 1,
          status: 'active' as const,
        };
      })
    )
  );

  await Match.query(trx).insert(
    CALENDARIO.map(([round, local, visita], i) => {
      const goles = round <= JORNADAS_JUGADAS ? GOLES[i] : null;
      const eventos = goles?.map(([teamSide, n], g): MatchEvent => {
        const equipo = teamSide === 'home' ? local : visita;
        const { firstName, lastName } = nombreJugador(equipo, n);
        return { type: 'goal', teamSide, playerId: jugadorId(equipo, n), playerName: `${firstName} ${lastName}`, minute: 12 + g * 19 };
      });
      const conFecha = round <= JORNADAS_JUGADAS + 1;
      return {
        id: id(301 + i),
        tournamentId: TORNEO,
        round,
        homeTeamId: EQUIPOS[local].id,
        awayTeamId: EQUIPOS[visita].id,
        venueId: conFecha ? EQUIPOS[local].sede : null,
        refereeId: conFecha ? ARBITRO : null,
        scheduledAt: conFecha ? sabado(round, i % 2 ? 11 : 9).toISOString() : null,
        ...(goles && {
          status: 'played',
          homeScore: goles.filter(([lado]) => lado === 'home').length,
          awayScore: goles.filter(([lado]) => lado === 'away').length,
          // jsonb: un arreglo sin convertir llegaría a Postgres como arreglo SQL.
          matchEvents: JSON.stringify(eventos) as unknown as MatchEvent[],
        }),
      };
    })
  );

  // Jornada 3 con el plazo vencido; de la 4 en adelante, hasta el miércoles anterior a las 6 p. m.
  await ScheduleDeadline.query(trx).insert(
    [3, 4, 5, 6].map((round) => ({
      tournamentId: TORNEO,
      round,
      deadlineAt: new Date(round === 3 ? Date.now() - DIA : sabado(round, 18).getTime() - 3 * DIA).toISOString(),
    }))
  );

  // Una solicitud pendiente de cada tipo, para aprobar o rechazar como Admin.
  await MatchScheduleRequest.query(trx).insert({
    matchId: id(301 + CALENDARIO.findIndex(([round, local]) => round === 3 && local === 0)),
    tournamentId: TORNEO,
    teamId: MI_EQUIPO.id,
    requestedBy: ENCARGADO,
    scheduledAt: new Date(sabado(3, 15).getTime() + DIA).toISOString(),
    venueId: MI_EQUIPO.sede,
    reason: 'La cancha está ocupada el sábado',
  });
  await PlayerChangeRequest.query(trx).insert([
    {
      tournamentId: TORNEO,
      teamId: MI_EQUIPO.id,
      subject: 'player' as const,
      type: 'add' as const,
      payload: { name: 'Pablo Ureña', firstName: 'Pablo', lastName: 'Ureña', birthYear: 2001, idDocumentNumber: 'PRUEBA-099' },
      requestedByUserId: ENCARGADO,
    },
    {
      tournamentId: TORNEO,
      teamId: MI_EQUIPO.id,
      subject: 'staff' as const,
      type: 'add' as const,
      payload: { fullName: 'Marta Salas', idDocumentNumber: 'PRUEBA-T09', type: 'masseur' },
      requestedByUserId: ENCARGADO,
    },
  ]);

  await TeamSanction.query(trx).insert([
    { tournamentId: TORNEO, teamId: RIVAL.id, reason: 'Llegó tarde al partido', amount: 15000, sanctionDate: soloFecha(sabado(1, 9)), isPublic: true, createdBy: ADMIN },
    { tournamentId: TORNEO, teamId: MI_EQUIPO.id, reason: 'Uniforme incompleto', amount: 10000, sanctionDate: soloFecha(sabado(2, 9)), isPublic: false, createdBy: ADMIN },
  ]);
}

const get = async (request: Request) => {
  await requireRole(request, 'system_admin');
  return estado();
};

/** Crea los datos de prueba; si ya existen, los deja como nuevos. */
const reset = async (request: Request, h: ResponseToolkit) => {
  await requireRole(request, 'system_admin');
  const { userId } = request.auth.credentials as { userId: string };
  const datos = await Tournament.transaction(async (trx) => {
    await borrar(request, trx);
    await crear(userId, trx);
    return estado(trx);
  });
  return h.response(datos).code(201);
};

const remove = async (request: Request, h: ResponseToolkit) => {
  await requireRole(request, 'system_admin');
  await Tournament.transaction((trx) => borrar(request, trx));
  return h.response().code(204);
};

export const demoRoutes: Plugin<void> = {
  name: 'demoRoutes',
  register: (server: Server) => {
    const opciones = (description: string) => ({
      auth: { mode: 'required' as const },
      tags: ['api', 'demo'],
      description,
      notes: 'Requires system_admin role.',
    });
    server.route([
      { method: 'GET', path: '/demo', options: opciones('Demo tournament and accounts, if they exist'), handler: get },
      { method: 'POST', path: '/demo', options: opciones('Create the demo data, or reset it'), handler: reset },
      { method: 'DELETE', path: '/demo', options: opciones('Delete the demo data'), handler: remove },
    ]);
  },
};
