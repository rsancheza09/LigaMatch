import { Model } from './Model';
import { Team } from './Team';

export class TeamInvitation extends Model {
  static tableName = 'team_invitations';

  id!: string;
  teamId!: string;
  email!: string;
  token!: string;
  status!: 'pending' | 'accepted' | 'expired';
  expiresAt!: string;
  createdAt!: string;
  updatedAt!: string;
  // Relación cargada con withGraphFetched (solo tipos).
  declare team?: Team;

  static get relationMappings() {
    return {
      team: {
        relation: Model.BelongsToOneRelation,
        modelClass: Team,
        join: {
          from: 'team_invitations.team_id',
          to: 'teams.id',
        },
      },
    };
  }
}
