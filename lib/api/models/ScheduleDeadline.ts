import { Model } from './Model';

/** Fecha y hora límite para que los encargados programen los partidos de una jornada. */
export class ScheduleDeadline extends Model {
  static tableName = 'schedule_deadlines';

  id!: string;
  tournamentId!: string;
  round!: number;
  deadlineAt!: string | Date;
  createdAt!: string;
  updatedAt!: string;
}
