import knex, { type Knex } from 'knex';
import './environment';
import { configuracionKnex } from './db-config';

const g = globalThis as unknown as { _knex?: Knex };
export const db: Knex = g._knex ?? knex(configuracionKnex);
if (process.env.NODE_ENV !== 'production') g._knex = db; // evita abrir conexiones nuevas en cada recarga de desarrollo

export default db;
