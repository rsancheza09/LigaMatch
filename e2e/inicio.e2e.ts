import { expect, test } from "@playwright/test";

test("la página de inicio muestra el título y las categorías", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(/Fútbol sala|Futsal/i).first()).toBeVisible();
});

test("la API responde en /health a través del proxy de la web", async ({ request }) => {
  const r = await request.get("/health");
  expect(r.ok()).toBeTruthy();
  expect(await r.json()).toEqual({ status: "OK" });
});
