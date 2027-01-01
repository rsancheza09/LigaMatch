import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { consultar, crearCuenta, entrar, type Sesion } from "./ayudas";

const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const enDias = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString();

/** Llama a la API y exige el código esperado. */
const api =
  (request: APIRequestContext) =>
  async (quien: Sesion | null, metodo: string, ruta: string, esperado: number, data?: unknown) => {
    const r = await request.fetch(`/api${ruta}`, { method: metodo, headers: quien?.headers, data });
    const texto = await r.text();
    expect(r.status(), `${metodo} ${ruta}: ${texto.slice(0, 300)}`).toBe(esperado);
    return texto ? JSON.parse(texto) : undefined;
  };

/** Un torneo con dos equipos y un partido, y una persona de cada perfil creada por el super admin. */
const preparar = async (request: APIRequestContext) => {
  const llamar = api(request);
  const superAdmin = await crearCuenta(request, true);
  const torneo = await llamar(superAdmin, "POST", "/tournaments", 201, { name: `Copa ${randomUUID()}`, sport: "soccer" });
  const equipo = (name: string) => llamar(superAdmin, "POST", `/tournaments/${torneo.id}/teams`, 201, { name });
  const local = await equipo("Locales");
  const visita = await equipo("Visitantes");
  const usuario = async (datos: object) => {
    const email = `e2e-${randomUUID()}@prueba.local`;
    await llamar(superAdmin, "POST", "/users", 201, { email, password: "Prueba123!", ...datos });
    return entrar(request, email, "Prueba123!");
  };
  const admin = await usuario({ roleNames: ["tournament_admin"], adminTournamentIds: [torneo.id] });
  const encargado = await usuario({ roleNames: ["team_admin"], teamIds: [local.id] });
  const rival = await usuario({ roleNames: ["team_admin"], teamIds: [visita.id] });
  const arbitro = await usuario({ roleNames: ["referee"], refereeTournamentIds: [torneo.id] });
  const partido = await llamar(admin, "POST", `/tournaments/${torneo.id}/matches`, 201, {
    homeTeamId: local.id,
    awayTeamId: visita.id,
    round: 1,
  });
  return { llamar, superAdmin, torneo, local, visita, admin, encargado, rival, arbitro, partido };
};

test("las cuentas solo las crea el super admin", async ({ request }) => {
  const { llamar, admin, superAdmin, encargado } = await preparar(request);
  await llamar(null, "POST", "/auth/register", 404, { email: "x@prueba.local", password: "Prueba123!" });
  await llamar(admin, "GET", "/users", 403);
  await llamar(admin, "POST", "/users", 403, { email: "x@prueba.local", password: "Prueba123!", roleNames: ["referee"] });
  await llamar(superAdmin, "POST", "/users", 400, { email: "x@prueba.local", password: "Prueba123!", roleNames: ["system_admin"] });

  // Una cuenta desactivada no entra, ni con la sesión que ya tenía abierta.
  await llamar(superAdmin, "PATCH", `/users/${encargado.id}`, 200, { isActive: false });
  await llamar(encargado, "GET", "/auth/me", 401);
  await llamar(null, "POST", "/auth/login", 401, { email: encargado.email, password: "Prueba123!" });
  await llamar(superAdmin, "PATCH", `/users/${superAdmin.id}`, 400, { isActive: false });
});

test("cada quien cambia su contraseña dando la actual", async ({ request }) => {
  const cuenta = await crearCuenta(request);
  const llamar = api(request);
  await llamar(cuenta, "POST", "/auth/change-password", 400, { currentPassword: "otra", newPassword: "Nueva123!" });
  await llamar(cuenta, "POST", "/auth/change-password", 204, { currentPassword: cuenta.password, newPassword: "Nueva123!" });
  await entrar(request, cuenta.email, "Nueva123!");
});

test("el admin solo modifica los torneos que administra; el super admin, todos", async ({ request }) => {
  const a = await preparar(request);
  const b = await preparar(request);
  await a.llamar(a.admin, "PATCH", `/tournaments/${a.torneo.id}`, 200, { isPublic: true });
  await a.llamar(a.admin, "PATCH", `/tournaments/${b.torneo.id}`, 403, { isPublic: true });
  await a.llamar(a.admin, "PATCH", `/teams/${b.local.id}`, 403, { name: "Ajeno" });
  await a.llamar(a.superAdmin, "PATCH", `/tournaments/${b.torneo.id}`, 200, { isPublic: true });
  await a.llamar(a.superAdmin, "PATCH", `/teams/${b.local.id}`, 200, { name: "Corregido" });
  // El admin asigna arbitraje, pero otros admins solo los pone el super admin.
  await a.llamar(a.admin, "POST", `/tournaments/${a.torneo.id}/admins`, 403, { email: b.admin.email });
  await a.llamar(a.admin, "POST", `/tournaments/${a.torneo.id}/referees`, 201, { email: b.arbitro.email });
  await a.llamar(a.encargado, "POST", `/tournaments/${a.torneo.id}/referees`, 403, { email: b.arbitro.email });
});

test("el encargado cambia logo y datos directo, y jugadores y cuerpo técnico con aprobación", async ({ request }) => {
  const { llamar, admin, encargado, rival, local, torneo } = await preparar(request);
  await llamar(encargado, "PATCH", `/teams/${local.id}`, 200, { name: "Locales FC", description: "Nuevo" });
  await llamar(encargado, "POST", `/teams/${local.id}/logo`, 200, { fileBase64: PIXEL });
  await llamar(rival, "PATCH", `/teams/${local.id}`, 403, { name: "Hackeado" });
  await llamar(encargado, "POST", `/teams/${local.id}/managers`, 403, { email: rival.email });

  const jugador = await llamar(encargado, "POST", `/teams/${local.id}/players`, 202, { firstName: "Ana", lastName: "Mora" });
  const persona = { fullName: "Luis Rojas", idDocumentNumber: "1-1111-1111", type: "coach" };
  const tecnico = await llamar(encargado, "POST", `/teams/${local.id}/technical-staff`, 202, persona);
  let equipo = await llamar(encargado, "GET", `/teams/${local.id}`, 200);
  expect([equipo.players, equipo.technicalStaff]).toEqual([[], []]);

  await llamar(encargado, "POST", `/player-change-requests/${jugador.id}/approve`, 403);
  await llamar(admin, "POST", `/player-change-requests/${jugador.id}/approve`, 200);
  await llamar(admin, "POST", `/player-change-requests/${tecnico.id}/approve`, 200);
  equipo = await llamar(encargado, "GET", `/teams/${local.id}`, 200);
  expect(equipo.players).toHaveLength(1);
  expect(equipo.technicalStaff[0].fullName).toBe("Luis Rojas");

  const ruta = `/teams/${local.id}/technical-staff/${equipo.technicalStaff[0].id}`;
  const cambio = await llamar(encargado, "PATCH", ruta, 202, { fullName: "Luis R." });
  await llamar(admin, "POST", `/player-change-requests/${cambio.id}/reject`, 200);
  const baja = await llamar(encargado, "DELETE", ruta, 202);
  const pendientes = await llamar(admin, "GET", `/tournaments/${torneo.id}/player-change-requests?status=pending`, 200);
  expect(pendientes[0].staff.fullName).toBe("Luis Rojas");
  await llamar(admin, "POST", `/player-change-requests/${baja.id}/approve`, 200);
  expect((await llamar(encargado, "GET", `/teams/${local.id}`, 200)).technicalStaff).toEqual([]);
});

test("la sanción privada solo la ven los administradores y el equipo sancionado", async ({ request }) => {
  const { llamar, admin, encargado, rival, arbitro, local, torneo } = await preparar(request);
  const ruta = `/tournaments/${torneo.id}/sanctions`;
  await llamar(null, "GET", ruta, 401);
  await llamar(admin, "PATCH", `/tournaments/${torneo.id}`, 200, { isPublic: true });
  const base = { teamId: local.id, sanctionDate: "2026-12-01" };
  await llamar(encargado, "POST", ruta, 403, { ...base, reason: "No", isPublic: true });
  await llamar(admin, "POST", ruta, 201, { ...base, reason: "Pública", isPublic: true });
  const privada = await llamar(admin, "POST", ruta, 201, { ...base, reason: "Privada", amount: 5000, isPublic: false });
  expect(privada.sanctionDate).toBe("2026-12-01");

  const visibles = async (quien: Sesion) =>
    ((await llamar(quien, "GET", ruta, 200)) as { reason: string }[]).map((s) => s.reason).sort();
  // Sin sesión no sale ninguna, aunque el torneo y la sanción sean públicos.
  await llamar(null, "GET", ruta, 401);
  expect(await visibles(rival)).toEqual(["Pública"]);
  expect(await visibles(arbitro)).toEqual(["Pública"]);
  expect(await visibles(encargado)).toEqual(["Privada", "Pública"]);
  expect(await visibles(admin)).toEqual(["Privada", "Pública"]);

  await llamar(admin, "PATCH", `${ruta}/${privada.id}`, 200, { isPublic: true });
  expect(await visibles(rival)).toEqual(["Privada", "Pública"]);
  await llamar(admin, "DELETE", `${ruta}/${privada.id}`, 204);
});

test("el encargado local programa hasta la fecha límite y los cambios los aprueba el admin", async ({ request }) => {
  const { llamar, admin, encargado, rival, torneo, partido } = await preparar(request);
  const programar = `/matches/${partido.id}/schedule`;
  const limite = `/tournaments/${torneo.id}/schedule-deadlines/1`;
  const primera = enDias(5);
  const segunda = enDias(6);
  await llamar(rival, "PATCH", programar, 403, { scheduledAt: primera });
  await llamar(encargado, "PATCH", programar, 400, { scheduledAt: enDias(-1) });
  await llamar(encargado, "PUT", limite, 403, { deadlineAt: enDias(1) });
  await llamar(admin, "PUT", limite, 200, { deadlineAt: enDias(-1) });
  await llamar(encargado, "PATCH", programar, 400, { scheduledAt: primera });
  await llamar(admin, "PUT", limite, 200, { deadlineAt: enDias(1) });
  expect((await llamar(encargado, "PATCH", programar, 200, { scheduledAt: primera })).status).toBe("applied");

  const fecha = async () => (await llamar(admin, "GET", `/tournaments/${torneo.id}/matches`, 200))[0].scheduledAt;
  const pedido = await llamar(encargado, "PATCH", programar, 202, { scheduledAt: segunda, reason: "Cancha ocupada" });
  expect(await fecha()).toBe(primera);
  // Volver a pedir actualiza la misma solicitud en vez de crear otra.
  expect((await llamar(encargado, "PATCH", programar, 202, { scheduledAt: segunda })).id).toBe(pedido.id);
  await llamar(encargado, "POST", `/schedule-requests/${pedido.id}/approve`, 403);
  await llamar(admin, "POST", `/schedule-requests/${pedido.id}/approve`, 200);
  await llamar(admin, "POST", `/schedule-requests/${pedido.id}/approve`, 400);
  expect(await fecha()).toBe(segunda);
});

test("arbitraje ve los partidos que le asignan", async ({ request }) => {
  const { llamar, admin, arbitro, encargado, torneo, partido } = await preparar(request);
  const ruta = `/tournaments/${torneo.id}/matches/${partido.id}`;
  await llamar(admin, "PATCH", ruta, 400, { refereeId: encargado.id });
  await llamar(admin, "PATCH", ruta, 200, { refereeId: arbitro.id });
  expect((await llamar(arbitro, "GET", "/referee/matches", 200)).map((p: { id: string }) => p.id)).toEqual([partido.id]);
  await llamar(arbitro, "PATCH", ruta, 403, { homeScore: 1, awayScore: 0 });
});

test("el super admin ve como otra cuenta sin tocar lo privado de esa cuenta", async ({ request }) => {
  const { llamar, superAdmin, admin, encargado, local, visita } = await preparar(request);
  await llamar(admin, "POST", `/users/${encargado.id}/view-as`, 403);
  await llamar(superAdmin, "POST", `/users/${superAdmin.id}/view-as`, 400);

  const { token, user } = await llamar(superAdmin, "POST", `/users/${encargado.id}/view-as`, 200);
  expect(user).toMatchObject({ id: encargado.id, isSuperAdmin: false, roles: ["team_admin"] });
  const vista = { ...encargado, headers: { authorization: `Bearer ${token}` } };
  expect(await llamar(vista, "GET", "/auth/me", 200)).toMatchObject({ id: encargado.id, viewingAs: true, isSuperAdmin: false });

  // Puede exactamente lo mismo que esa cuenta.
  await llamar(vista, "PATCH", `/teams/${local.id}`, 200, { name: "Desde la vista" });
  await llamar(vista, "PATCH", `/teams/${visita.id}`, 403, { name: "Ajeno" });
  await llamar(vista, "GET", "/users", 403);
  // Lo privado de la cuenta queda fuera.
  await llamar(vista, "GET", "/messages/conversations", 403);
  await llamar(vista, "PATCH", "/auth/me", 403, { name: "Otro" });
  await llamar(vista, "POST", "/auth/change-password", 403, { currentPassword: "Prueba123!", newPassword: "Nueva123!" });
  await llamar(encargado, "GET", "/messages/conversations", 200);
});

test("pantallas: crear un usuario, verlo como árbitro y volver", async ({ page, request }) => {
  const { superAdmin, torneo } = await preparar(request);
  await page.goto("/register");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Correo electrónico").fill(superAdmin.email);
  await page.getByLabel(/^Contraseña/).fill(superAdmin.password);
  await page.locator("form").getByRole("button", { name: "Iniciar sesión" }).click();

  await page.getByRole("button", { name: "Usuarios" }).click();
  await page.getByRole("button", { name: "Crear usuario" }).click();
  const correo = `e2e-${randomUUID()}@prueba.local`;
  const dialogo = page.getByRole("dialog");
  await dialogo.getByLabel("Correo").fill(correo);
  await dialogo.getByLabel("Arbitraje").check();
  await dialogo.getByLabel("Torneos donde arbitra").fill(torneo.name);
  await page.getByRole("option", { name: torneo.name }).click();
  await dialogo.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Cuenta creada.")).toBeVisible();

  await page.getByLabel("Buscar por nombre o correo").fill(correo);
  await page.getByRole("row", { name: correo }).getByRole("button", { name: "Ver como" }).click();
  await expect(page.getByText(`Estás viendo como ${correo}`)).toBeVisible();
  await expect(page.getByRole("button", { name: "Usuarios" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Crear equipo" })).toHaveCount(0);
  await page.getByRole("button", { name: "Mis partidos" }).first().click();
  await expect(page.getByText("Aún no tienes partidos asignados.")).toBeVisible();

  await page.getByRole("button", { name: "Volver a Super Admin" }).click();
  await expect(page.getByRole("button", { name: "Usuarios" })).toBeVisible();
});

test("la página pública usa tarjetas en celular, y las sanciones solo salen con sesión", async ({ page, request }) => {
  const { llamar, admin, rival, torneo, local, partido } = await preparar(request);
  await llamar(admin, "PATCH", `/tournaments/${torneo.id}`, 200, { isPublic: true });
  await llamar(admin, "POST", `/tournaments/${torneo.id}/sanctions`, 201, {
    teamId: local.id,
    reason: "Llegó tarde",
    sanctionDate: "2026-12-26",
    isPublic: true,
    amount: null,
  });
  await llamar(admin, "PATCH", `/tournaments/${torneo.id}/matches/${partido.id}`, 200, {
    homeScore: 1,
    awayScore: 0,
    status: "played",
    matchEvents: [{ type: "goal", teamSide: "home", playerName: "Ana Mora" }],
  });
  const tarjetas = ["tarjeta-partido", "tarjeta-goleador", "tarjeta-sancion"];

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/tournaments/${torneo.slug}`);
  await expect(page.getByTestId("tarjeta-goleador")).toHaveCount(1);
  await expect(page.getByText(/sanci/i)).toHaveCount(0);

  await page.evaluate(({ headers, user }) => {
    localStorage.setItem("ligamatch_token", headers.authorization.replace("Bearer ", ""));
    localStorage.setItem("ligamatch_user", JSON.stringify(user));
  }, rival);
  await page.reload();
  for (const id of tarjetas) await expect(page.getByTestId(id)).toHaveCount(1);
  await expect(page.getByTestId("tarjeta-goleador")).toContainText("Ana Mora");

  await page.setViewportSize({ width: 1280, height: 900 });
  for (const id of tarjetas) await expect(page.getByTestId(id)).toHaveCount(0);
  await expect(page.getByRole("columnheader", { name: "Jornada" })).toBeVisible();
});

test("el super admin crea datos de prueba y entra a cada perfil con un clic", async ({ page, request }) => {
  const { llamar, superAdmin, admin, torneo } = await preparar(request);
  await llamar(admin, "POST", "/demo", 403);
  await llamar(admin, "DELETE", "/demo", 403);
  await llamar(superAdmin, "DELETE", "/demo", 204);

  await page.goto("/login");
  await page.evaluate(({ token, user }) => {
    localStorage.setItem("ligamatch_token", token);
    localStorage.setItem("ligamatch_user", JSON.stringify(user));
  }, { token: superAdmin.headers.authorization.slice(7), user: superAdmin.user });
  const abrir = async () => {
    await page.goto("/dashboard");
    await page.getByRole("banner").getByRole("button", { name: /e2e-/ }).click();
    await page.getByRole("menuitem", { name: "Ver como" }).click();
  };
  await abrir();
  await page.getByRole("button", { name: "Crear datos de prueba" }).click();
  for (const [perfil, nombre] of [["Admin", "Admin de prueba"], ["Encargado de Equipo", "Encargado de prueba"], ["Arbitraje", "Árbitro de prueba"]]) {
    await page.getByRole("group", { name: "Datos de prueba" }).getByRole("button", { name: perfil, exact: true }).click();
    await expect(page.getByText(`Estás viendo como ${nombre}`)).toBeVisible();
    await page.getByRole("button", { name: "Volver a Super Admin" }).click();
    await expect(page.getByRole("button", { name: "Usuarios" })).toBeVisible();
    await abrir();
  }

  // Lo pendiente se puede decidir como en un torneo real.
  const demo = await llamar(superAdmin, "GET", "/demo", 200);
  const [cambio] = await llamar(superAdmin, "GET", `/tournaments/${demo.tournament.id}/schedule-requests`, 200);
  await llamar(superAdmin, "POST", `/schedule-requests/${cambio.id}/approve`, 200);
  expect(await llamar(superAdmin, "GET", `/tournaments/${demo.tournament.id}/sanctions`, 200)).toHaveLength(2);

  // Una cuenta de prueba metida en un torneo real impide borrar; al quitarla, se borra solo lo de prueba.
  const idAdmin = demo.accounts[0].id;
  await llamar(superAdmin, "PATCH", `/users/${idAdmin}`, 200, { adminTournamentIds: [demo.tournament.id, torneo.id] });
  await llamar(superAdmin, "DELETE", "/demo", 409);
  await llamar(superAdmin, "PATCH", `/users/${idAdmin}`, 200, { adminTournamentIds: [demo.tournament.id] });
  await page.getByRole("button", { name: "Borrar datos de prueba" }).click();
  await page.getByRole("button", { name: "Borrar datos de prueba" }).click();
  await expect(page.getByRole("button", { name: "Crear datos de prueba" })).toBeVisible();
  expect(await llamar(superAdmin, "GET", "/demo", 200)).toEqual({ tournament: null, accounts: [] });
  await llamar(superAdmin, "GET", `/tournaments/${torneo.slug}`, 200);
});

test("el calendario en celular muestra tres jornadas por página y abre en la actual", async ({ page, request }) => {
  const { llamar, admin, torneo, local, visita, partido } = await preparar(request);
  await llamar(admin, "PATCH", `/tournaments/${torneo.id}`, 200, { isPublic: true });
  const jugado = { homeScore: 1, awayScore: 0, status: "played" };
  const ids = [partido.id];
  for (const round of [2, 3, 4]) {
    const m = await llamar(admin, "POST", `/tournaments/${torneo.id}/matches`, 201, { homeTeamId: local.id, awayTeamId: visita.id, round });
    ids.push(m.id);
  }
  const jornada = (n: number) => page.getByRole("heading", { name: `Jornada ${n}`, exact: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/tournaments/${torneo.slug}`);
  await expect(page.getByTestId("tarjeta-partido")).toHaveCount(3);
  await expect(jornada(1)).toBeVisible();
  await expect(page.getByRole("button", { name: "Anterior", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Siguiente", exact: true }).click();
  await expect(jornada(4)).toBeInViewport();
  await expect(page.getByTestId("tarjeta-partido")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Siguiente", exact: true })).toBeDisabled();

  for (const id of ids.slice(0, 3)) await llamar(admin, "PATCH", `/tournaments/${torneo.id}/matches/${id}`, 200, jugado);
  await page.reload();
  await expect(jornada(4)).toBeVisible();
  await expect(jornada(1)).toHaveCount(0);
});

test("los datos de prueba se pueden poner en un torneo que ya existe y quitarse sin tocarlo", async ({ page, request }) => {
  const { llamar, superAdmin, admin, torneo, local, visita, partido } = await preparar(request);
  await llamar(superAdmin, "DELETE", "/demo", 204);
  await llamar(superAdmin, "POST", "/demo", 409, { tournamentId: torneo.id }); // ya tiene partidos
  expect(await llamar(superAdmin, "GET", "/demo", 200)).toEqual({ tournament: null, accounts: [] });

  await llamar(admin, "DELETE", `/tournaments/${torneo.id}/matches/${partido.id}`, 200);
  // Un límite que ya estaba puesto se respeta.
  await consultar("insert into schedule_deadlines (tournament_id, round, deadline_at) values ($1, 4, $2)", [torneo.id, enDias(9)]);
  const foto = async () => ({
    torneo: await consultar("select * from tournaments where id = $1", [torneo.id]),
    equipos: await consultar("select * from teams where tournament_id = $1 order by id", [torneo.id]),
    inscritos: await consultar("select * from tournament_teams where tournament_id = $1 order by team_id", [torneo.id]),
    admins: await consultar("select * from tournament_admins where tournament_id = $1 order by user_id", [torneo.id]),
    arbitros: await consultar("select * from tournament_referees where tournament_id = $1 order by user_id", [torneo.id]),
    limites: await consultar("select * from schedule_deadlines where tournament_id = $1 order by round", [torneo.id]),
    partidos: await consultar("select * from matches where tournament_id = $1", [torneo.id]),
  });
  const antes = await foto();

  await page.goto("/login");
  await page.evaluate(({ headers, user }) => {
    localStorage.setItem("ligamatch_token", headers.authorization.replace("Bearer ", ""));
    localStorage.setItem("ligamatch_user", JSON.stringify(user));
  }, superAdmin);
  await page.goto(`/tournaments/${torneo.slug}`);
  await page.getByRole("button", { name: "Ver como" }).click();
  const grupo = page.getByRole("group", { name: "Datos de prueba" });
  await expect(grupo.getByRole("combobox")).toHaveText(torneo.name);
  await grupo.getByRole("button", { name: "Crear datos de prueba" }).click();
  await expect(grupo.getByText(`Están en ${torneo.name}.`)).toBeVisible();
  const durante = await foto();
  expect(durante.torneo).toEqual(antes.torneo);
  expect(durante.partidos).toHaveLength(12);
  expect(durante.equipos.map((e) => (e as { id: string }).id)).toEqual(expect.arrayContaining([local.id, visita.id]));

  await grupo.getByRole("button", { name: "Admin", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/tournaments/${torneo.slug}$`));
  await expect(page.getByText("Estás viendo como Admin de prueba")).toBeVisible();
  await expect(page.getByText("Halcones de Prueba").first()).toBeVisible();

  await llamar(superAdmin, "DELETE", "/demo", 204);
  expect(await foto()).toEqual(antes);
});
