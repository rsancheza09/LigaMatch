import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";
import { consultar, crearCuenta } from "./ayudas";

/** Ficha Tica de mentira (FILIAL_PALMARES_URL en playwright.config.ts). */
type Jugador = { id: string; nombre: string; apellidos: string; nacimiento: string | null; cedula: string | null };
const jugador = (nombre: string, nacimiento: string, cedula: string | null): Jugador => ({ id: randomUUID(), nombre, apellidos: "Prueba", nacimiento, cedula });
const U11 = { id: randomUUID(), nombre: "U11", anios: [2016, 2017] };
const U13 = { id: randomUUID(), nombre: "U13", anios: [2014, 2015] };
let plantel: Record<string, Jugador[]>;
let ficha: Server;

test.beforeAll(async () => {
  ficha = createServer((req, res) => {
    const id = req.url?.match(/^\/api\/filial\/equipos\/?(.*)$/)?.[1];
    const equipo = [U11, U13].find((e) => e.id === id);
    const datos = id === "" ? [U11, U13].map((e) => ({ ...e, jugadores: plantel[e.id].length })) : equipo && { ...equipo, jugadores: plantel[equipo.id] };
    res.statusCode = req.headers.authorization !== "Bearer filial-e2e" ? 401 : datos ? 200 : 404;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(res.statusCode === 200 ? datos : {}));
  });
  await new Promise<void>((listo) => ficha.listen(3299, listo));
});
test.afterAll(() => new Promise<void>((listo) => { ficha.closeAllConnections(); ficha.close(() => listo()); }));
test.beforeEach(() => {
  plantel = {
    [U11.id]: [jugador("Ana", "2016-03-01", "209990001"), jugador("Beto", "2017-05-02", null), jugador("Caro", "2015-08-03", "209990003")],
    [U13.id]: [jugador("Dani", "2014-01-04", "209990004")],
  };
});

const jugadoresDe = (teamId: string) =>
  consultar<{ name: string; status: string; categoria: string | null; id_document_type: string | null; birth_date: string }>(
    `select p.name, p.status, c.name as categoria, p.id_document_type, p.birth_date::text from players p
       left join tournament_age_categories c on c.id = p.tournament_age_category_id where p.team_id = $1 order by p.name`,
    [teamId]
  );

test("incluir un equipo de la filial carga sus jugadores y actualizar respeta lo decidido en el torneo", async ({ request }) => {
  const admin = await crearCuenta(request, true);
  const llamar = async (metodo: string, ruta: string, esperado: number, data?: unknown) => {
    const r = await request.fetch(`/api${ruta}`, { method: metodo, headers: admin.headers, data });
    expect(r.status(), await r.text()).toBe(esperado);
    return r.json();
  };
  const torneo = await llamar("POST", "/tournaments", 201, {
    name: `Filiales ${randomUUID()}`, sport: "soccer", categoryType: "ages",
    ageCategories: [{ name: "U11", minBirthYear: 2017, maxBirthYear: 2016 }],
  });
  const ruta = (equipo: string) => `/affiliates/palmares/teams/${equipo}/tournaments/${torneo.id}`;

  const r = await llamar("PUT", ruta(U11.id), 201);
  expect(r).toMatchObject({ teamName: "LDA Palmares U11", created: true, added: 3, updated: 0, skipped: [], missing: [] });
  expect(await jugadoresDe(r.teamId)).toEqual([
    { name: "Ana Prueba", status: "active", categoria: "U11", id_document_type: "cedula_nacional", birth_date: "2016-03-01" },
    { name: "Beto Prueba", status: "active", categoria: "U11", id_document_type: null, birth_date: "2017-05-02" },
    { name: "Caro Prueba", status: "active", categoria: null, id_document_type: "cedula_nacional", birth_date: "2015-08-03" },
  ]);
  const detalle = await llamar("GET", `/tournaments/${torneo.id}`, 200);
  expect(detalle.teams.map((e: { name: string }) => e.name)).toEqual(["LDA Palmares U11"]);

  // Ana se quita en el torneo, Caro sale del equipo en la filial, Beto corrige su nombre y entra Eva.
  const [ana, beto] = plantel[U11.id];
  const [{ id: idAna }] = await consultar<{ id: string }>("select id from players where affiliate_player_id = $1", [ana.id]);
  await llamar("DELETE", `/teams/${r.teamId}/players/${idAna}`, 200);
  plantel[U11.id] = [ana, { ...beto, nombre: "Alberto" }, jugador("Eva", "2016-09-09", "209990005")];
  expect(await llamar("PUT", ruta(U11.id), 200)).toMatchObject({ teamId: r.teamId, created: false, added: 1, updated: 2, missing: ["Caro Prueba"] });
  expect((await jugadoresDe(r.teamId)).map((j) => [j.name, j.status])).toEqual([
    ["Alberto Prueba", "active"], ["Ana Prueba", "unsubscribed"], ["Caro Prueba", "active"], ["Eva Prueba", "active"],
  ]);

  // Quien ya juega en un equipo del torneo no entra en otro.
  plantel[U13.id].push(beto);
  expect(await llamar("PUT", ruta(U13.id), 201)).toMatchObject({ added: 1, skipped: ["Beto Prueba"] });
});

test("las filiales solo las usa el super admin", async ({ request }) => {
  const { headers } = await crearCuenta(request);
  expect((await request.get("/api/affiliates", { headers })).status()).toBe(403);
  expect((await request.get(`/api/affiliates/palmares/teams/${U11.id}/players`, { headers })).status()).toBe(403);
  expect((await request.put(`/api/affiliates/palmares/teams/${U11.id}/tournaments/${randomUUID()}`, { headers })).status()).toBe(403);
  expect((await request.get("/api/affiliates/palmares/teams")).status()).toBe(401);
});

test("el super admin incluye LDA Palmares desde el panel", async ({ page, request }) => {
  const { email, password, headers } = await crearCuenta(request, true);
  const name = `Copa ${randomUUID()}`;
  expect((await request.post("/api/tournaments", { headers, data: { name, sport: "soccer" } })).status()).toBe(201);
  await page.goto("/login");
  await page.getByLabel(/Correo electrónico/i).fill(email);
  await page.getByLabel(/^Contraseña/i).fill(password);
  await page.locator("form").getByRole("button", { name: /^Iniciar sesión$/i }).click();
  await page.getByRole("button", { name: "Filiales de LDA" }).click();
  await expect(page.getByRole("heading", { name: "LDA Palmares", exact: true })).toBeVisible();
  const equipo = page.getByRole("group", { name: "LDA Palmares U11" });
  await equipo.getByRole("button", { name: "Incluir en un torneo" }).click();
  const ventana = page.getByRole("dialog");
  await expect(ventana.getByText("Ana Prueba")).toBeVisible();
  await expect(ventana.getByText("Falta la cédula")).toHaveCount(1);
  await ventana.getByLabel("Torneo").click();
  await page.getByRole("option", { name }).click();
  await ventana.getByRole("button", { name: "Incluir equipo" }).click();
  await expect(page.getByText(`LDA Palmares U11 quedó inscrito en ${name}.`)).toBeVisible();
  await page.getByRole("alert").getByRole("button", { name: "Ver equipo" }).click();
  await expect(page.getByText("Ana Prueba").first()).toBeVisible();
});
