import type { Knex } from 'knex';
import { knexSnakeCaseMappers } from 'objection';
import pg from 'pg';

// Las fechas (DATE) se devuelven como texto 'YYYY-MM-DD', sin convertir a Date con zona horaria.
const DATE_OID = 1082;
pg.types.setTypeParser(DATE_OID, (value) => value);

const URL_LOCAL = 'postgres://postgres@localhost:5545/ligamatch';

export function urlBase(): string {
  return process.env.DATABASE_URL || URL_LOCAL;
}

/** Supabase y cualquier base remota exigen SSL; la local (localhost) no. */
function necesitaSsl(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return !['localhost', '127.0.0.1', '::1'].includes(host);
  } catch {
    return false;
  }
}

export const configuracionKnex: Knex.Config = {
  client: 'pg',
  connection: {
    connectionString: urlBase(),
    ssl: necesitaSsl(urlBase()) && { rejectUnauthorized: false },
  },
  // serverless (Vercel): pocas conexiones por instancia; usar el pooler de Supabase en DATABASE_URL.
  pool: { min: 0, max: Number(process.env.DB_POOL_MAX ?? 3) },
  ...knexSnakeCaseMappers(),
};
