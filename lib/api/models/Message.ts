import { Model } from './Model';
import { Conversation } from './Conversation';
import { User } from './User';

export class Message extends Model {
  static tableName = 'messages';

  id!: string;
  conversationId!: string;
  senderId!: string;
  body!: string;
  emailSentAt?: string | null;
  createdAt!: string;
  updatedAt!: string;

  static get relationMappings() {
    return {
      conversation: {
        relation: Model.BelongsToOneRelation,
        modelClass: Conversation,
        join: {
          from: 'messages.conversation_id',
          to: 'conversations.id',
        },
      },
      sender: {
        relation: Model.BelongsToOneRelation,
        modelClass: User,
        join: {
          from: 'messages.sender_id',
          to: 'users.id',
        },
      },
    };
  }
}
