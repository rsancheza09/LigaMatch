import { badGateway } from '@hapi/boom';
import type { Request } from '@hapi/hapi';
import { createNotFound } from '../errors';
import { getLang, t } from '../i18n';

/**
 * Filiales de LDA cuyos equipos se pueden incluir en un torneo. Cada una tiene su propia app, que entrega los equipos
 * y jugadores en /api/filial/equipos con una clave compartida (en LDA Palmares, Ficha Tica).
 */
const FILIALES = [
  {
    key: 'palmares',
    name: 'LDA Palmares',
    url: () => process.env.FILIAL_PALMARES_URL || 'https://ldaoccidente.com',
    token: () => process.env.FILIAL_PALMARES_TOKEN,
  },
];
export type Filial = (typeof FILIALES)[number];
export const filiales = (): Filial[] => FILIALES;

export type EquipoFilial = { id: string; nombre: string; anios: number[]; jugadores: number };
export type JugadorFilial = { id: string; nombre: string; apellidos: string; nacimiento: string | null; cedula: string | null };

export function buscarFilial(request: Request, key: string): Filial {
  const filial = FILIALES.find((f) => f.key === key);
  if (!filial) throw createNotFound(request, 'errors.affiliateNotFound');
  return filial;
}

async function pedir<T>(request: Request, filial: Filial, ruta: string): Promise<T> {
  const fallo = (motivo: string) => {
    console.error(`[filiales] ${filial.name}: ${motivo}`);
    return badGateway(t(getLang(request), 'errors.affiliateUnavailable', { name: filial.name }));
  };
  const token = filial.token();
  if (!token) throw fallo('falta la clave');
  let r: Response;
  try {
    r = await fetch(`${filial.url().replace(/\/$/, '')}/api/filial/equipos${ruta}`, {
      headers: { authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    throw fallo(err instanceof Error ? err.message : 'sin conexión');
  }
  if (r.status === 404 && ruta) throw createNotFound(request, 'errors.teamNotFound');
  if (!r.ok) throw fallo(`respondió ${r.status}`);
  return r.json() as Promise<T>;
}

export const equiposDeFilial = (request: Request, filial: Filial) => pedir<EquipoFilial[]>(request, filial, '');
export const equipoDeFilial = (request: Request, filial: Filial, id: string) =>
  pedir<{ id: string; nombre: string; jugadores: JugadorFilial[] }>(request, filial, `/${id}`);

/** "U11" se inscribe como "LDA Palmares U11". */
export const nombreEnTorneo = (filial: Filial, equipo: string): string =>
  equipo.toLowerCase().includes(filial.name.toLowerCase()) ? equipo : `${filial.name} ${equipo}`;

/** La app de la filial guarda el número sin decir de qué documento es; solo se indica cuando no hay duda. */
export function tipoDeDocumento(numero: string | null): string | null {
  const digitos = (numero ?? '').replace(/-/g, '');
  if (/^\d{9}$/.test(digitos)) return 'cedula_nacional';
  if (/^\d{11,12}$/.test(digitos)) return 'dimex';
  return null;
}
