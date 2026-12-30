import { Model } from './Model';

/** Cuenta de arbitraje asignada a un torneo. */
export class TournamentReferee extends Model {
  static tableName = 'tournament_referees';

  id!: string;
  userId!: string;
  tournamentId!: string;
  createdAt!: string;
  updatedAt!: string;
}
