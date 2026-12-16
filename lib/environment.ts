import { config } from 'dotenv';

declare global {
  namespace NodeJS {
    interface ProcessEnv {
      CORS_ORIGIN?: string;
      DATABASE_URL?: string;
      DB_POOL_MAX?: string;
      ENV?: string;
      OPENAI_API_KEY?: string;
      OPENAI_MODEL?: string;
      SUPABASE_URL?: string;
      SUPABASE_SERVICE_ROLE_KEY?: string;
    }
  }
}

// Next.js ya carga .env.local/.env; esto cubre los scripts que corren fuera de Next (knex, semillas).
// dotenv no pisa variables que ya existen.
config({ path: ['.env.local', '.env'], quiet: true });
