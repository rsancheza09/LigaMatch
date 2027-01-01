import { Model } from './Model';
import type { AnyQueryBuilder } from 'objection';
import { Player } from './Player';
import { TeamInvitation } from './TeamInvitation';
import { TeamMember } from './TeamMember';
import { TeamTechnicalStaff } from './TeamTechnicalStaff';
import { TeamUniform } from './TeamUniform';
import { TeamVenue } from './TeamVenue';
import { Tournament } from './Tournament';
import { TournamentGroup } from './TournamentGroup';

export class Team extends Model {
  static tableName = 'teams';

  id!: string;
  tournamentId!: string; // Primary/origin tournament
  sport!: string;
  groupId?: string;
  name!: string;
  logoUrl?: string | null;
  ownerEmail?: string;
  description?: string;
  /** Equipo traído de una filial (lib/api/filiales) y su id en la app de esa filial. */
  affiliateKey?: string | null;
  affiliateTeamId?: string | null;
  createdAt!: string;
  updatedAt!: string;
  // Relaciones cargadas con withGraphFetched (solo tipos).
  declare tournament?: Tournament;

  static get relationMappings() {
    return {
      tournament: {
        relation: Model.BelongsToOneRelation,
        modelClass: Tournament,
        join: {
          from: 'teams.tournamentId',
          to: 'tournaments.id',
        },
      },
      group: {
        relation: Model.BelongsToOneRelation,
        modelClass: TournamentGroup,
        join: {
          from: 'teams.groupId',
          to: 'tournament_groups.id',
        },
      },
      players: {
        relation: Model.HasManyRelation,
        modelClass: Player,
        join: {
          from: 'teams.id',
          to: 'players.teamId',
        },
        modify: (qb: AnyQueryBuilder) => qb.orderBy('status', 'asc').orderBy('sortOrder', 'asc').orderBy('name', 'asc'),
      },
      members: {
        relation: Model.HasManyRelation,
        modelClass: TeamMember,
        join: {
          from: 'teams.id',
          to: 'team_members.teamId',
        },
      },
      invitations: {
        relation: Model.HasManyRelation,
        modelClass: TeamInvitation,
        join: {
          from: 'teams.id',
          to: 'team_invitations.teamId',
        },
      },
      venues: {
        relation: Model.HasManyRelation,
        modelClass: TeamVenue,
        join: {
          from: 'teams.id',
          to: 'team_venues.teamId',
        },
      },
      technicalStaff: {
        relation: Model.HasManyRelation,
        modelClass: TeamTechnicalStaff,
        join: {
          from: 'teams.id',
          to: 'team_technical_staff.teamId',
        },
        modify: (qb: AnyQueryBuilder) => qb.orderBy('sortOrder', 'asc').orderBy('fullName', 'asc'),
      },
      uniforms: {
        relation: Model.HasManyRelation,
        modelClass: TeamUniform,
        join: {
          from: 'teams.id',
          to: 'team_uniforms.teamId',
        },
        modify: (qb: AnyQueryBuilder) => qb.orderBy('sortOrder', 'asc'),
      },
    };
  }
}
