import { Model } from './Model';
import { Player } from './Player';

export type PlayerDocumentType = 'player_id_copy' | 'birth_certificate' | 'guardian_id_copy';

export class PlayerDocument extends Model {
  static tableName = 'player_documents';

  id!: string;
  playerId!: string;
  documentType!: PlayerDocumentType;
  fileUrl!: string;
  fileName!: string | null;
  mimeType!: string | null;
  createdAt!: string;
  updatedAt!: string;

  static get relationMappings() {
    return {
      player: {
        relation: Model.BelongsToOneRelation,
        modelClass: Player,
        join: {
          from: 'player_documents.player_id',
          to: 'players.id',
        },
      },
    };
  }
}
