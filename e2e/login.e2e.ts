import { expect, test } from "@playwright/test";

test("el usuario demo inicia sesión y llega al panel", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel(/Correo electrónico|Email/i).fill("demo@ligamatch.local");
  await page.getByLabel(/^(Contraseña|Password)/i).fill("Demo123!");
  await page.locator("form").getByRole("button", { name: /^(Iniciar sesión|Sign in)$/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);
});

test("una contraseña incorrecta muestra error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel(/Correo electrónico|Email/i).fill("demo@ligamatch.local");
  await page.getByLabel(/^(Contraseña|Password)/i).fill("incorrecta");
  await page.locator("form").getByRole("button", { name: /^(Iniciar sesión|Sign in)$/i }).click();
  await expect(page.getByText(/inválidas|incorrectos|invalid|incorrect/i)).toBeVisible();
});

test("el panel muestra los torneos que administra el usuario demo", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel(/Correo electrónico|Email/i).fill("demo@ligamatch.local");
  await page.getByLabel(/^(Contraseña|Password)/i).fill("Demo123!");
  await page.locator("form").getByRole("button", { name: /^(Iniciar sesión|Sign in)$/i }).click();
  await expect(page.getByText(/^[1-9]\d* torneos que administro$/)).toBeVisible();
});
