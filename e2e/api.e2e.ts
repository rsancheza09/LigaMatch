import { expect, test } from "@playwright/test";

test("la documentación de la API (Swagger) carga en /api/documentation", async ({ request }) => {
  const r = await request.get("/api/documentation");
  expect(r.ok()).toBeTruthy();
  const json = await request.get("/api/swagger.json");
  expect((await json.json()).info.title).toBe("LigaMatch API");
});

test("las respuestas grandes de la API llegan como JSON válido", async ({ request }) => {
  const r = await request.get("/api/tournaments", { headers: { "accept-encoding": "gzip, deflate, br" } });
  expect(r.ok()).toBeTruthy();
  expect(Array.isArray(await r.json())).toBeTruthy();
});
