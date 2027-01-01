import '../environment';

import Inert from '@hapi/inert';
import Vision from '@hapi/vision';
import type { Plugin } from '@hapi/hapi';
import Hapi from '@hapi/hapi';
import HapiSwagger from 'hapi-swagger';
import { authPlugin } from './auth/authPlugin';
import { authRoutes } from './auth/authRoutes';
import { demoRoutes } from './demo/demoRoutes';
import { filialRoutes } from './filiales/filialRoutes';
import { healthRoutes } from './health/healthRoutes';
import { swaggerOptions } from './swagger/swaggerConfig';
import { matchRoutes } from './matches/matchRoutes';
import { messageRoutes } from './messages/messageRoutes';
import { notificationRoutes } from './notifications/notificationRoutes';
import { sanctionRoutes } from './sanctions/sanctionRoutes';
import { scheduleRoutes } from './schedule/scheduleRoutes';
import { teamRoutes } from './teams/teamRoutes';
import { staffRoutes } from './tournaments/staffRoutes';
import { tournamentRoutes } from './tournaments/tournamentRoutes';
import { userRoutes } from './users/userRoutes';

/**
 * Servidor Hapi con todas las rutas de la API, sin escuchar en un puerto:
 * Next.js le pasa cada petición de /api/* con `server.inject` (ver app/api/[...ruta]/route.ts).
 */
export const crearServidor = async (): Promise<Hapi.Server> => {
  const server = Hapi.server({
    routes: {
      cors: false, // mismo origen que la web: no hace falta CORS
      // Por defecto Hapi responde solo "Invalid request payload input" y no dice qué campo falló.
      // Devolver el error de Joi tal cual nombra el campo (p. ej. "\"ageCategories[0].name\" is not allowed to be empty").
      validate: { failAction: (_request, _h, err) => { throw err; } },
    },
  });
  await server.register([Inert, Vision]);

  const plugins: Plugin<void>[] = [
    authPlugin,
    authRoutes,
    healthRoutes,
    tournamentRoutes,
    teamRoutes,
    matchRoutes,
    staffRoutes,
    sanctionRoutes,
    scheduleRoutes,
    userRoutes,
    demoRoutes,
    filialRoutes,
    notificationRoutes,
    messageRoutes,
  ];
  await server.register(plugins);

  await server.register({
    plugin: HapiSwagger,
    options: swaggerOptions,
  });

  server.ext('onPreResponse', (request, h) => {
    const response = request.response;
    if (response && 'isBoom' in response && (response as { isBoom?: boolean }).isBoom) {
      const err = response as {
        output?: { statusCode: number; payload?: Record<string, unknown> };
        message?: string;
        stack?: string;
        reformat?: (debug?: boolean) => void;
      };
      if ((err.output?.statusCode ?? 0) >= 500) {
        console.error('[500]', err.message || err.output, err.stack);
        if (process.env.NODE_ENV !== 'production' && typeof err.reformat === 'function') {
          err.reformat(true);
        }
      }
    }
    return h.continue;
  });

  await server.initialize();
  return server;
};
