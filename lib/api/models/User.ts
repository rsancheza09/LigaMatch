import { Model } from './Model';

export class User extends Model {
  static tableName = 'users';

  id!: string;
  email!: string;
  passwordHash!: string;
  name?: string;
  plan!: 'free' | 'pro' | 'fullPro';
  /** Una cuenta desactivada no puede entrar y sus sesiones dejan de valer. */
  isActive!: boolean;
  createdAt!: string;
  updatedAt!: string;
}
