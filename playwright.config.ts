import { defineConfig } from "@playwright/test";

/** Base local creada por scripts/dev-db.sh (npm run db:reset). */
const DB = "postgres://postgres@localhost:5545/ligamatch";
const PUERTO = 3201;

/** Un servidor de desarrollo propio para las pruebas (no choca con `npm run dev`). */
export default defineConfig({
  testDir: "./e2e",
  testMatch: /.*\.e2e\.ts/,
  workers: 1,
  fullyParallel: false,
  timeout: 90_000,
  expect: { timeout: 20_000 }, // el servidor de desarrollo compila cada página la primera vez
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PUERTO}`, locale: "es-CR", trace: "retain-on-failure" },
  webServer: {
    command: `npx next dev -p ${PUERTO}`,
    url: `http://localhost:${PUERTO}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { NEXT_DIST_DIR: ".next-e2e", DATABASE_URL: DB, JWT_SECRET: "secreto-e2e", FILIAL_PALMARES_URL: "http://localhost:3299", FILIAL_PALMARES_TOKEN: "filial-e2e" },
  },
});
