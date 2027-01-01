import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readPlayerFile, saveUploadedFileFromBase64, uploadTournamentImage } from './uploadService';

const PNG = `data:image/png;base64,${Buffer.from('imagen').toString('base64')}`;

describe('uploadService con Supabase Storage', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://proyecto.supabase.co/';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_prueba';
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response('ok', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    vi.unstubAllGlobals();
  });

  it('guarda el documento del jugador en el bucket privado y devuelve la ruta relativa', async () => {
    const r = await saveUploadedFileFromBase64(PNG, 'cedula.png', 'image/png', 'player_id_copy');
    expect(r.url).toMatch(/^players\/[0-9a-f-]+\.png$/);
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe(`https://proyecto.supabase.co/storage/v1/object/jugadores/${r.url.slice('players/'.length)}`);
    expect(init.headers).toMatchObject({ apikey: 'sb_secret_prueba', 'Content-Type': 'image/png' });
    expect(init.headers.Authorization).toBeUndefined(); // las claves sb_secret_ no son JWT
  });

  it('lee el documento desde Supabase', async () => {
    fetchMock.mockResolvedValueOnce(new Response(Buffer.from('contenido'), { status: 200 }));
    const datos = await readPlayerFile('players/0a1b2c3d-0000-0000-0000-000000000000.pdf');
    expect(datos?.toString()).toBe('contenido');
  });

  it('sube el logo del torneo al bucket público y devuelve su URL', async () => {
    const url = await uploadTournamentImage(PNG, 'logo', 'torneo-1');
    expect(url).toMatch(/^https:\/\/proyecto\.supabase\.co\/storage\/v1\/object\/public\/torneos\/tournaments\/torneo-1\/logo-[0-9a-f-]+\.png$/);
  });

  it('si Supabase rechaza la clave, responde 502 y dice el motivo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ message: 'Invalid API key' }), { status: 401 }));
    await expect(uploadTournamentImage(PNG, 'logo', 'torneo-1')).rejects.toMatchObject({
      message: expect.stringContaining('Invalid API key'),
      output: { statusCode: 502 },
    });
  });

  it('un tipo de imagen no permitido responde 400', async () => {
    await expect(uploadTournamentImage('data:image/svg+xml;base64,AAAA', 'logo', 'torneo-1')).rejects.toMatchObject({
      output: { statusCode: 400 },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
