import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { crearCuenta } from "./ayudas";

test("solo el super admin puede crear torneos, y no de fútbol sala", async ({ request }) => {
  const crear = async (headers: Record<string, string>, sport: string) =>
    (await request.post("/api/tournaments", { headers, data: { name: "Copa de prueba", sport } })).status();

  const normal = await crearCuenta(request, false);
  expect(await crear(normal.headers, "soccer")).toBe(403);

  const admin = await crearCuenta(request, true);
  expect((await (await request.get("/api/auth/me", { headers: admin.headers })).json()).isSuperAdmin).toBe(true);
  expect(await crear(admin.headers, "futsal")).toBe(400);
  expect(await crear(admin.headers, "soccer")).toBe(201);
});

test("la lista pública no incluye fútbol sala", async ({ request }) => {
  const torneos = (await (await request.get("/api/tournaments")).json()) as { sport: string }[];
  expect(torneos.length).toBeGreaterThan(0);
  expect(torneos.filter((t) => t.sport === "futsal")).toEqual([]);
});

for (const superAdmin of [false, true]) {
  test(`el panel ${superAdmin ? "deja crear torneos al super admin" : "no ofrece crear torneos a las demás cuentas"}`, async ({ page, request }) => {
    const { email, password } = await crearCuenta(request, superAdmin);
    await page.goto("/login");
    await page.getByLabel(/Correo electrónico|Email/i).fill(email);
    await page.getByLabel(/^(Contraseña|Password)/i).fill(password);
    await page.locator("form").getByRole("button", { name: /^(Iniciar sesión|Sign in)$/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("button", { name: "Mi perfil" })).toBeVisible();
    // Los equipos los crea el administrador del torneo.
    await expect(page.getByRole("button", { name: "Crear equipo" })).toHaveCount(superAdmin ? 1 : 0);
    await expect(page.getByText("Fútbol sala", { exact: true })).toHaveCount(0);
    const crear = page.getByRole("button", { name: "Crear torneo", exact: true });
    if (!superAdmin) return expect(crear).toHaveCount(0);

    await crear.click();
    const nombre = `Copa ${randomUUID()}`;
    await page.getByLabel(/Nombre del torneo/i).fill(nombre);
    await page.locator("form button[type=submit]").click();
    // Al terminar de crear, el panel vuelve solo a Inicio.
    await expect(page.getByRole("heading", { name: /^Bienvenido/ })).toBeVisible();
    await page.getByRole("button", { name: "Torneos que administro", exact: true }).first().click();
    await expect(page.getByText(nombre).first()).toBeVisible();
  });
}
