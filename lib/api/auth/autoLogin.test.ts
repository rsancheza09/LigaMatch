import type { Server } from '@hapi/hapi';
import { credencialesLocales } from '../../ingreso-automatico';
import { crearServidor } from '../index';

const findOne = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('../models', async (original) => {
  const modelos = await original<typeof import('../models')>();
  vi.spyOn(modelos.User, 'query').mockReturnValue({ findOne } as never);
  return modelos;
});

const configurar = (nodeEnv: string) => {
  vi.stubEnv('NODE_ENV', nodeEnv);
  vi.stubEnv('VERCEL', '');
  vi.stubEnv('ADMIN_LOCAL_EMAIL', 'admin@prueba.local');
  vi.stubEnv('ADMIN_LOCAL_PASSWORD', 'clave-de-prueba');
};

describe('ingreso automático', () => {
  let server: Server;
  const pedir = async (host: string) =>
    (await server.inject({ method: 'POST', url: '/auth/auto-login', headers: { host } })).statusCode;

  beforeAll(async () => { server = await crearServidor(); });
  beforeEach(() => findOne.mockClear());
  afterEach(() => vi.unstubAllEnvs());

  it('en desarrollo y desde localhost usa la cuenta configurada', async () => {
    configurar('development');
    expect(await pedir('localhost:3000')).toBe(401); // el usuario simulado no existe
    expect(findOne).toHaveBeenCalledWith({ email: 'admin@prueba.local' });
  });

  it('en producción no existe, aunque las variables estén definidas', async () => {
    configurar('production');
    expect(credencialesLocales()).toBeNull();
    expect(await pedir('localhost:3000')).toBe(404);
    expect(findOne).not.toHaveBeenCalled();
  });

  it('en Vercel no existe', () => {
    configurar('development');
    vi.stubEnv('VERCEL', '1');
    expect(credencialesLocales()).toBeNull();
  });

  it('desde otro equipo de la red responde 404', async () => {
    configurar('development');
    expect(await pedir('192.168.1.20:3000')).toBe(404);
    expect(findOne).not.toHaveBeenCalled();
  });

  it('sin variables responde 404', async () => {
    configurar('development');
    vi.stubEnv('ADMIN_LOCAL_PASSWORD', '');
    expect(await pedir('localhost:3000')).toBe(404);
  });
});
