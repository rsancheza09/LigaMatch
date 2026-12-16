import type { Server } from '@hapi/hapi';
import { crearServidor } from '@/lib/api';

// La API de LigaMatch (Hapi) corre dentro de Next.js: cada petición a /api/* se le pasa a Hapi sin abrir un puerto.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60; // extracción de documentos con IA

const g = globalThis as unknown as { _hapi?: Promise<Server> };
const servidor = () => (g._hapi ??= crearServidor());

async function atender(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const ruta = url.pathname.replace(/^\/api(?=\/|$)/, '') || '/';
  const headers: Record<string, string> = {};
  req.headers.forEach((v, k) => {
    // La compresión la hace Next.js/Vercel; si Hapi también comprime, el navegador recibe el cuerpo dos veces codificado.
    if (k !== 'accept-encoding') headers[k] = v;
  });
  const conCuerpo = !['GET', 'HEAD'].includes(req.method);
  const payload = conCuerpo ? Buffer.from(await req.arrayBuffer()) : undefined;

  const r = await (await servidor()).inject({
    method: req.method,
    url: ruta + url.search,
    headers,
    payload,
    remoteAddress: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim(),
  });

  const salida = new Headers();
  for (const [k, v] of Object.entries(r.headers)) {
    if (v == null || ['content-length', 'content-encoding', 'connection', 'transfer-encoding'].includes(k)) continue;
    for (const valor of Array.isArray(v) ? v : [v]) salida.append(k, String(valor));
  }
  const sinCuerpo = req.method === 'HEAD' || [204, 304].includes(r.statusCode);
  return new Response(sinCuerpo ? null : new Uint8Array(r.rawPayload), { status: r.statusCode, headers: salida });
}

export { atender as GET, atender as POST, atender as PUT, atender as PATCH, atender as DELETE, atender as HEAD, atender as OPTIONS };
