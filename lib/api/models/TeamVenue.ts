import { Model } from './Model';
import { Team } from './Team';

export class TeamVenue extends Model {
  static tableName = 'team_venues';

  id!: string;
  teamId!: string;
  name!: string;
  isOfficial!: boolean;
  sortOrder!: number;
  createdAt!: string;
  updatedAt!: string;

  static get relationMappings() {
    return {
      team: {
        relation: Model.BelongsToOneRelation,
        modelClass: Team,
        join: {
          from: 'team_venues.teamId',
          to: 'teams.id',
        },
      },
    };
  }
}
