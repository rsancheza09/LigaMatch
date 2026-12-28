import { randomUUID } from "node:crypto";
import { expect, type APIRequestContext } from "@playwright/test";
import bcrypt from "bcrypt";
import { Client } from "pg";

export const consultar = async <T extends object>(sql: string, valores: unknown[] = []): Promise<T[]> => {
  const db = new Client({ connectionString: "postgres://postgres@localhost:5545/ligamatch" });
  await db.connect();
  try {
    return (await db.query(sql, valores)).rows as T[];
  } finally {
    await db.end();
  }
};

/** Crea una cuenta directo en la base local (ya nadie se registra solo) e inicia sesión. */
export const crearCuenta = async (request: APIRequestContext, superAdmin = false) => {
  const email = `e2e-${randomUUID()}@prueba.local`;
  const password = `Aa1!${randomUUID()}`;
  const [{ id }] = await consultar<{ id: string }>("insert into users (email, password_hash) values ($1, $2) returning id", [
    email,
    await bcrypt.hash(password, 4),
  ]);
  if (superAdmin) {
    await consultar("insert into user_roles (user_id, role_id) select $1, id from roles where name = 'system_admin'", [id]);
  }
  const sesion = await entrar(request, email, password);
  expect(sesion.user.isSuperAdmin).toBe(superAdmin);
  return sesion;
};

export const entrar = async (request: APIRequestContext, email: string, password: string) => {
  const r = await request.post("/api/auth/login", { data: { email, password } });
  expect(r.status()).toBe(200);
  const { token, user } = await r.json();
  return { id: user.id as string, email, password, user, headers: { authorization: `Bearer ${token}` } };
};
export type Sesion = Awaited<ReturnType<typeof entrar>>;
