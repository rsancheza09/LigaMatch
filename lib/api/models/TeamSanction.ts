import { Model } from './Model';
import { Team } from './Team';

/** Sanción a un equipo. Si no es pública, solo la ven los administradores y el equipo sancionado. */
export class TeamSanction extends Model {
  static tableName = 'team_sanctions';

  id!: string;
  tournamentId!: string;
  teamId!: string;
  reason!: string;
  amount!: number | string | null;
  sanctionDate!: string;
  isPublic!: boolean;
  createdBy!: string | null;
  createdAt!: string;
  updatedAt!: string;

  static get relationMappings() {
    return {
      team: {
        relation: Model.BelongsToOneRelation,
        modelClass: Team,
        join: { from: 'team_sanctions.teamId', to: 'teams.id' },
      },
    };
  }
}
