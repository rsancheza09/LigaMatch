import '../lib/environment';
import type { Knex } from 'knex';
import { configuracionKnex } from '../lib/db-config';

// Migraciones y datos de prueba (knex). Uso: npm run db:migrate | db:seed | db:reset
const config: Knex.Config = {
  ...configuracionKnex,
  migrations: { directory: './migraciones', extension: 'ts' },
  seeds: { directory: './seeds', extension: 'ts' },
};

export default config;
