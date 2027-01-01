import type { Plugin, Request, ResponseToolkit, Server } from '@hapi/hapi';
import Joi from 'joi';
import type { PartialModelObject, Transaction } from 'objection';
import { createNotFound } from '../errors';
import { Player, Team, Tournament, TournamentAgeCategory, TournamentTeam } from '../models';
import { requireRole } from '../utils/requireRole';
import {
  buscarFilial,
  equipoDeFilial,
  equiposDeFilial,
  filiales,
  nombreEnTorneo,
  tipoDeDocumento,
  type JugadorFilial,
} from './filiales';

const soloSuperAdmin = (request: Request) => requireRole(request, 'system_admin');

const list = async (request: Request) => {
  await soloSuperAdmin(request);
  return filiales().map(({ key, name }) => ({ key, name }));
};

const listTeams = async (request: Request) => {
  await soloSuperAdmin(request);
  const filial = buscarFilial(request, (request.params as { key: string }).key);
  const [equipos, inscritos] = await Promise.all([
    equiposDeFilial(request, filial),
    TournamentTeam.query()
      .whereIn('teamId', Team.query().where({ affiliateKey: filial.key }).select('id'))
      .withGraphFetched('[team, tournament]')
      .orderBy('createdAt'),
  ]);
  const porNumero = new Intl.Collator('es', { numeric: true }); // U7 antes que U11
  return equipos.sort((a, b) => porNumero.compare(a.nombre, b.nombre)).map((e) => ({
    id: e.id,
    name: nombreEnTorneo(filial, e.nombre),
    birthYears: e.anios,
    playerCount: e.jugadores,
    registrations: inscritos
      .filter((x) => x.team?.affiliateTeamId === e.id)
      .map((x) => ({ teamId: x.teamId, tournamentId: x.tournamentId, tournamentName: x.tournament?.name ?? '' })),
  }));
};

const listPlayers = async (request: Request) => {
  await soloSuperAdmin(request);
  const { key, teamId } = request.params as { key: string; teamId: string };
  const { jugadores } = await equipoDeFilial(request, buscarFilial(request, key), teamId);
  return jugadores.map((j) => ({
    id: j.id,
    name: `${j.nombre} ${j.apellidos}`.trim(),
    birthDate: j.nacimiento,
    hasIdDocument: !!j.cedula,
  }));
};

/**
 * Agrega los jugadores nuevos y actualiza los datos de los que ya estaban. Nunca quita ni reinscribe a nadie: esa
 * decisión es del torneo. Quien ya está en otro equipo del mismo torneo no se agrega.
 */
async function cargarJugadores(team: Team, tournamentId: string, jugadores: JugadorFilial[], trx: Transaction) {
  // Una consulta a la vez: dentro de la transacción todas van por la misma conexión.
  const enEquipo = await Player.query(trx).where({ teamId: team.id });
  const enOtros = await Player.query(trx)
    .whereIn('teamId', TournamentTeam.query(trx).where({ tournamentId }).whereNot({ teamId: team.id }).select('teamId'))
    .where({ status: 'active' })
    .select('idDocumentNumber', 'affiliatePlayerId');
  const categorias = await TournamentAgeCategory.query(trx).where({ tournamentId });
  const ocupados = new Set(enOtros.flatMap((p) => [p.idDocumentNumber, p.affiliatePlayerId]).filter(Boolean));
  let orden = Math.max(0, ...enEquipo.map((p) => p.sortOrder));
  const nuevos: PartialModelObject<Player>[] = [];
  const skipped: string[] = [];
  const encontrados = new Set<string>();
  let updated = 0;

  for (const j of jugadores) {
    const name = `${j.nombre} ${j.apellidos}`.trim();
    const tipo = tipoDeDocumento(j.cedula);
    const birthYear = j.nacimiento ? Number(j.nacimiento.slice(0, 4)) : undefined;
    const datos: PartialModelObject<Player> = {
      affiliatePlayerId: j.id,
      name,
      firstName: j.nombre,
      lastName: j.apellidos,
      // Lo que la filial todavía no tiene no borra lo que ya se completó en el torneo.
      ...(j.nacimiento && { birthDate: j.nacimiento, birthYear }),
      ...(j.cedula && { idDocumentNumber: j.cedula }),
      ...(tipo && { idDocumentType: tipo }),
    };
    const existente =
      enEquipo.find((p) => p.affiliatePlayerId === j.id) ??
      enEquipo.find((p) => !p.affiliatePlayerId && !!j.cedula && p.idDocumentNumber === j.cedula);
    if (existente) {
      encontrados.add(existente.id);
      await Player.query(trx).findById(existente.id).patch(datos);
      updated++;
    } else if (ocupados.has(j.id) || (j.cedula && ocupados.has(j.cedula))) {
      skipped.push(name);
    } else {
      // Hay torneos guardados con el año mínimo y el máximo al revés (2017 a 2016): se acepta cualquier orden.
      const categoria = categorias.find(
        (c) =>
          birthYear !== undefined &&
          Math.min(c.minBirthYear, c.maxBirthYear) <= birthYear &&
          birthYear <= Math.max(c.minBirthYear, c.maxBirthYear)
      );
      nuevos.push({ ...datos, teamId: team.id, tournamentAgeCategoryId: categoria?.id, sortOrder: ++orden, status: 'active' });
    }
  }
  if (nuevos.length) await Player.query(trx).insert(nuevos);
  return {
    added: nuevos.length,
    updated,
    skipped,
    /** Cargados antes que ya no están en el equipo de la filial. */
    missing: enEquipo.filter((p) => p.affiliatePlayerId && p.status === 'active' && !encontrados.has(p.id)).map((p) => p.name),
  };
}

/** Incluye el equipo en el torneo con sus jugadores. Si ya estaba, solo actualiza los jugadores. */
const register = async (request: Request, h: ResponseToolkit) => {
  await soloSuperAdmin(request);
  const { key, teamId, tournamentId } = request.params as { key: string; teamId: string; tournamentId: string };
  const filial = buscarFilial(request, key);
  const tournament = await Tournament.query().findById(tournamentId);
  if (!tournament) throw createNotFound(request, 'errors.tournamentNotFound');
  const equipo = await equipoDeFilial(request, filial, teamId);

  const resultado = await Team.transaction(async (trx) => {
    // Un torneo a la vez: dos clics seguidos no duplican el equipo ni sus jugadores.
    await Tournament.query(trx).findById(tournamentId).forUpdate();
    const origen = { affiliateKey: filial.key, affiliateTeamId: teamId };
    let team = await Team.query(trx)
      .findOne(origen)
      .whereIn('id', TournamentTeam.query(trx).where({ tournamentId }).select('teamId'));
    const created = !team;
    if (!team) {
      team = await Team.query(trx).insertAndFetch({
        ...origen,
        tournamentId,
        sport: tournament.sport,
        name: nombreEnTorneo(filial, equipo.nombre),
      });
      await TournamentTeam.query(trx).insert({ tournamentId, teamId: team.id });
    }
    return { teamId: team.id, teamName: team.name, created, ...(await cargarJugadores(team, tournamentId, equipo.jugadores, trx)) };
  });
  return h.response(resultado).code(resultado.created ? 201 : 200);
};

const key = Joi.string().max(32).required();
const uuid = Joi.string().uuid().required();

export const filialRoutes: Plugin<void> = {
  name: 'filialRoutes',
  register: (server: Server) => {
    const opciones = (description: string, params?: Joi.ObjectSchema) => ({
      auth: { mode: 'required' as const },
      tags: ['api', 'affiliates'],
      description,
      notes: 'Requires system_admin role.',
      ...(params && { validate: { params } }),
    });
    server.route([
      { method: 'GET', path: '/affiliates', options: opciones('LDA affiliates'), handler: list },
      {
        method: 'GET',
        path: '/affiliates/{key}/teams',
        options: opciones('Teams of an affiliate and the tournaments they are registered in', Joi.object({ key })),
        handler: listTeams,
      },
      {
        method: 'GET',
        path: '/affiliates/{key}/teams/{teamId}/players',
        options: opciones('Current players of an affiliate team', Joi.object({ key, teamId: uuid })),
        handler: listPlayers,
      },
      {
        method: 'PUT',
        path: '/affiliates/{key}/teams/{teamId}/tournaments/{tournamentId}',
        options: opciones(
          'Register an affiliate team with its players in a tournament, or refresh its players',
          Joi.object({ key, teamId: uuid, tournamentId: uuid })
        ),
        handler: register,
      },
    ]);
  },
};
