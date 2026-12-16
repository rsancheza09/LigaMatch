import { crearServidor } from './index';

describe('errores de validación', () => {
  it('dicen qué campo falló en vez de "Invalid request payload input"', async () => {
    const server = await crearServidor();
    const response = await server.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { password: 'Secreta123!' },
    });

    expect(response.statusCode).toBe(400);
    const body = response.result as { message: string };
    expect(body.message).not.toBe('Invalid request payload input');
    expect(body.message).toContain('email');
  });
});
