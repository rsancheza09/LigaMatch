import { Model } from './Model';
import { ConversationParticipant } from './ConversationParticipant';
import { Message } from './Message';

export class Conversation extends Model {
  static tableName = 'conversations';

  id!: string;
  createdAt!: string;
  updatedAt!: string;

  static get relationMappings() {
    return {
      participants: {
        relation: Model.HasManyRelation,
        modelClass: ConversationParticipant,
        join: {
          from: 'conversations.id',
          to: 'conversation_participants.conversation_id',
        },
      },
      messages: {
        relation: Model.HasManyRelation,
        modelClass: Message,
        join: {
          from: 'conversations.id',
          to: 'messages.conversation_id',
        },
      },
    };
  }
}
