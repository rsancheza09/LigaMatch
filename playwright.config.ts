import { defineConfig } from "@playwright/test";

/** Base local creada por scripts/dev-db.sh (npm run db:reset). */
const DB = "postgres://postgres@localhost:5545/ligamatch";
export const PUERTOS = { api: 3201, web: 3202 } as const;

/** Levanta la API y la web en puertos propios para no chocar con `npm run dev`; la web llama a la API por su propio proxy. */
export default defineConfig({
  testDir: "./e2e",
  testMatch: /.*\.e2e\.ts/,
  workers: 1,
  fullyParallel: false,
  timeout: 90_000,
  expect: { timeout: 20_000 }, // webpack compila la primera vez
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PUERTOS.web}`, locale: "es-CR", trace: "retain-on-failure" },
  webServer: [
    {
      command: "npm --prefix=api run start",
      url: `http://localhost:${PUERTOS.api}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { PORT: String(PUERTOS.api), HOST: "127.0.0.1", DATABASE_URL: DB, JWT_SECRET: "secreto-e2e", CORS_ORIGIN: `http://localhost:${PUERTOS.web}` },
    },
    {
      command: "npm --prefix=web run dev",
      url: `http://localhost:${PUERTOS.web}/static/`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: { PORT: String(PUERTOS.web), API_HOST: `http://localhost:${PUERTOS.web}`, API_PROXY_TARGET: `http://127.0.0.1:${PUERTOS.api}` },
    },
  ],
});
