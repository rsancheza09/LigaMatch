import type { RegisterOptions } from 'hapi-swagger';

export const swaggerOptions: RegisterOptions = {
  info: {
    title: 'LigaMatch API',
    version: '1.0.0',
    description: 'API for creating and managing sports tournaments',
  },
  // La API vive en /api dentro de Next.js (app/api/[...ruta]/route.ts quita el prefijo antes de pasarla a Hapi).
  basePath: '/api/',
  documentationPath: '/documentation',
  jsonPath: '/api/swagger.json',
  jsonRoutePath: '/swagger.json',
  swaggerUIPath: '/api/documentation/',
  routesBasePath: '/documentation/',
  securityDefinitions: {
    Bearer: {
      type: 'apiKey',
      name: 'Authorization',
      in: 'header',
      'x-keyPrefix': 'Bearer ',
    },
  },
  deReference: false,
};
