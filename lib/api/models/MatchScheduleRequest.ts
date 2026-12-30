import { Model } from './Model';
import { Match } from './Match';
import { Team } from './Team';
import { TeamVenue } from './TeamVenue';
import { User } from './User';

/** Cambio de programación que pide un encargado y decide el administrador. */
export class MatchScheduleRequest extends Model {
  static tableName = 'match_schedule_requests';

  id!: string;
  matchId!: string;
  tournamentId!: string;
  teamId!: string;
  requestedBy!: string | null;
  scheduledAt!: string | Date;
  venueId!: string | null;
  reason!: string | null;
  status!: 'pending' | 'approved' | 'rejected';
  decidedAt!: string | null;
  decidedBy!: string | null;
  createdAt!: string;
  updatedAt!: string;
  // Relación cargada con withGraphFetched (solo tipos).
  declare match?: Match;

  static get relationMappings() {
    const uno = (modelClass: typeof Model, campo: string, tabla: string) => ({
      relation: Model.BelongsToOneRelation,
      modelClass,
      join: { from: `match_schedule_requests.${campo}`, to: `${tabla}.id` },
    });
    return {
      match: uno(Match, 'matchId', 'matches'),
      team: uno(Team, 'teamId', 'teams'),
      venue: uno(TeamVenue, 'venueId', 'team_venues'),
      requester: uno(User, 'requestedBy', 'users'),
    };
  }
}
