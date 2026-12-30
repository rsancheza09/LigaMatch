import Jwt from '@hapi/jwt';
import type { Plugin } from '@hapi/hapi';
import { createForbidden } from '../errors';
import { User } from '../models/User';
import { tieneRol } from '../utils/requireRole';

const JWT_ISSUER = 'ligamatch';
const JWT_AUDIENCE = 'ligamatch';

/** Session duration: 24 hours. Token expires after this. */
const SESSION_TTL_SEC = 24 * 60 * 60;
/** "Ver como" dura menos que una sesión normal. */
const VER_COMO_TTL_SEC = 60 * 60;

/** Mientras el super admin ve como otra persona no toca lo privado de esa cuenta: contraseña, datos ni mensajes. */
const esPrivado = (method: string, path: string): boolean =>
  /\/messages(\/|$)/.test(path) || path.endsWith('/auth/change-password') || (path.endsWith('/auth/me') && method !== 'get');

export const authPlugin: Plugin<void> = {
  name: 'auth',
  register: async (server) => {
    await server.register(Jwt);

    const secret = process.env.JWT_SECRET || 'development-secret-change-in-production';

    server.auth.strategy('jwt', 'jwt', {
      keys: secret,
      verify: {
        iss: JWT_ISSUER,
        aud: JWT_AUDIENCE,
        exp: true,
        sub: false,
        maxAgeSec: SESSION_TTL_SEC,
      },
      validate: async (artifacts) => {
        const userId = artifacts.decoded.payload.userId as string;
        const user = await User.query().findById(userId);
        if (!user?.isActive) {
          return { isValid: false };
        }
        const actorId = artifacts.decoded.payload.actorId as string | undefined;
        if (actorId) {
          // Se revisa en cada petición: si el super admin deja de serlo, o la cuenta pasa a serlo, se corta.
          const actor = await User.query().findById(actorId);
          if (!actor?.isActive || !(await tieneRol(actorId, 'system_admin')) || (await tieneRol(user.id, 'system_admin'))) {
            return { isValid: false };
          }
        }
        return {
          isValid: true,
          credentials: {
            userId: user.id,
            email: user.email,
            actorId,
            payload: artifacts.decoded.payload,
          },
        };
      },
    });

    server.auth.default('jwt');

    server.ext('onPostAuth', (request, h) => {
      if (request.auth.credentials?.actorId && esPrivado(request.method, request.path)) {
        throw createForbidden(request, 'errors.notWhileViewingAs');
      }
      return h.continue;
    });
  },
};

export async function generateToken(userId: string, email: string, actorId?: string): Promise<string> {
  const secret = process.env.JWT_SECRET || 'development-secret-change-in-production';
  return Jwt.token.generate(
    {
      iss: JWT_ISSUER,
      aud: JWT_AUDIENCE,
      userId,
      email,
      ...(actorId && { actorId }),
    },
    {
      key: secret,
      algorithm: 'HS256',
    },
    {
      ttlSec: actorId ? VER_COMO_TTL_SEC : SESSION_TTL_SEC,
    }
  );
}
