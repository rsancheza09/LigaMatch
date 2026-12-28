import { expect, test } from "@playwright/test";

test("la página de inicio muestra el título y las categorías", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(/Ligas y campeonatos de fútbol|Football leagues/i)).toBeVisible();
  await expect(page.getByText(/Fútbol sala|Futsal/i)).toHaveCount(0);
});

test("la API responde en /api/health", async ({ request }) => {
  const r = await request.get("/api/health");
  expect(r.ok()).toBeTruthy();
  expect(await r.json()).toEqual({ status: "OK" });
});
