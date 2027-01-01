# LigaMatch

Plataforma para crear y gestionar torneos de **fútbol**. Fútbol sala está oculto por ahora (`MOSTRAR_FUTSAL` en `lib/web/constants/funciones.ts`) y solo el super admin (rol `system_admin`) puede crear torneos.

Una sola app **Next.js** (igual que Ficha Tica): las pantallas son rutas de `app/` y la API vive en `/api` dentro de la misma app.
Se despliega en **Vercel** con la base de datos y los archivos en **Supabase**.

**Funcionalidades principales:** torneos (crear, editar, grupos, sede única, categorías por edad), equipos, perfiles y permisos, sanciones, programación por jornada, jugadores (datos extendidos, padre/madre/encargado con cédula y teléfono, documentos y foto), sedes por equipo, calendario round-robin, resultados, clasificación, notificaciones, mensajería, reportes PDF (Pro), subida de imágenes. Ver [DEVELOPMENT_GUIDE.md](./DEVELOPMENT_GUIDE.md) para el estado detallado.

## Stack

| Parte    | Tecnología |
| -------- | ---------- |
| App      | Next.js 15 (App Router), React 19, TypeScript, MUI, i18n (ES/EN) |
| API      | Hapi.js dentro de `app/api/[...ruta]/route.ts`, Joi, Swagger en `/api/documentation` |
| Datos    | PostgreSQL (Supabase en producción), Knex + Objection, migraciones en `db/migraciones` |
| Archivos | Supabase Storage (o Cloudinary para imágenes); carpeta `uploads/` en desarrollo |
| Pruebas  | Vitest, Playwright (e2e), ESLint (`next lint`) |
| Hosting  | Vercel |

## Cómo correrlo (desarrollo local)
    npm install --legacy-peer-deps
    npm run db:reset      # Postgres local con migraciones y datos de prueba (puerto 5545)
    npm run dev           # http://localhost:3000 (API en http://localhost:3000/api)
    npm test              # Vitest
    npm run lint          # ESLint
    npm run e2e           # reinicia la base y corre Playwright

Sin `.env.local`, la app usa la base de `npm run db:reset`. Para cambiar algo, copia `.env.example` a `.env.local`.
`scripts/dev-db.sh` usa el Postgres 16 del sistema (`/usr/lib/postgresql/16/bin`) y se ejecuta como el usuario `postgres`.

## Despliegue (Vercel + Supabase)
1. **Supabase**: crea el proyecto. En Project Settings → Database copia la cadena del *Transaction pooler* (puerto 6543) y la *Direct connection* (puerto 5432).
2. **Migraciones**: desde tu máquina, con la conexión directa:

       DATABASE_URL="postgresql://postgres:...@db.xxxx.supabase.co:5432/postgres" npm run db:migrate

   Los datos de prueba (`npm run db:seed`) son solo para desarrollo: no los corras en producción.
3. **Storage**: en Project Settings → API copia la URL del proyecto y la clave secreta (`sb_secret_…` o `service_role`). Los buckets `jugadores` (privado) y `torneos` (público) se crean solos al subir el primer archivo.
4. **Vercel**: importa el repositorio (detecta Next.js solo) y agrega las variables de `.env.example`: `DATABASE_URL` (la del pooler), `JWT_SECRET`, `APP_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y, si los usas, `SMTP_URL`, `SMTP_FROM` y `OPENAI_API_KEY`.

Límite de Vercel: cada petición puede traer como máximo 4,5 MB, así que una foto o documento más grande que eso (unos 3 MB antes de pasarlo a base64) no se puede subir.

## Filiales de LDA

En el panel, el super admin tiene **Filiales de LDA**: los equipos de cada filial, para incluirlos en un torneo con sus jugadores. Las filiales están en `lib/api/filiales/filiales.ts`; por ahora, LDA Palmares, cuyos datos se leen de Ficha Tica (`/api/filial/equipos`) en el momento.

- Se cargan nombre, apellidos, fecha de nacimiento y cédula; en torneos por edad, también la categoría que le toca a cada jugador. No se traen fotos ni datos de los encargados.
- «Actualizar jugadores» agrega los nuevos y corrige los datos de los demás. No quita a nadie ni reinscribe a quien se quitó en el torneo.
- Requiere `FILIAL_PALMARES_TOKEN` con el mismo valor en los dos proyectos de Vercel y, antes de publicar, `db/supabase/2027-01-filiales.sql`.

## Datos de prueba

`npm run db:reset` (o `npm run db:seed`) crea usuarios y torneos de ejemplo.

### Usuarios

| Email                     | Password  | Role             | Description                                      |
| ------------------------- | --------- | ---------------- | ------------------------------------------------ |
| `admin@ligamatch.local`   | `Admin123!` | system_admin     | Full admin; can manage users                     |
| `demo@ligamatch.local`    | `Demo123!`  | tournament_admin | Can create and manage tournaments                |
| `team-competitive@ligamatch.local` | `Team123!` | team_admin | Team owner – Spring Soccer (competitive)         |
| `team-recreational@ligamatch.local` | `Team123!` | team_admin | Team owner – Campeonato Juvenil Futsal (recreational, age categories) |
| `team-amateur@ligamatch.local`     | `Team123!` | team_admin | Team owner – Liga Futsal Verano (amateur)       |
| `team-owner-4@ligamatch.local`     | `Team123!` | team_admin | Team owner – Copa Local (Leones FC)               |

### Sample Tournaments and Teams

After seeding, four tournaments are created for the demo user:

| Tournament                    | Type         | Teams                                      | Team owner logins                                                       |
| ----------------------------- | ------------ | ------------------------------------------ | ----------------------------------------------------------------------- |
| Spring Soccer League 2025     | competitive  | Central Park FC                             | `team-competitive@ligamatch.local`                                      |
| Campeonato Juvenil de Fútbol Sala | recreational | Rápidos U12                              | `team-recreational@ligamatch.local`                                     |
| Liga de Fútbol Sala Verano   | amateur      | Estrellas FC Sala                          | `team-amateur@ligamatch.local`                                          |
| Copa Local 2025               | competitive  | Estrellas FC, Dragones FC, Águilas FC, Leones FC | `team-competitive@ligamatch.local`, `team-recreational@ligamatch.local`, `team-amateur@ligamatch.local`, `team-owner-4@ligamatch.local` |

**Copa Local 2025** is ideal for testing the match calendar and results: it has four registered teams ready for schedule generation.

### Using the Test Data

1. **Run the seed** (if not already done):

   ```bash
   npm run db:seed
   ```

2. **Sign in via the web app** at [http://localhost:3000](http://localhost:3000):

   - Go to **Sign in**
   - Use `demo@ligamatch.local` / `Demo123!` to log in as a tournament creator
   - Use `admin@ligamatch.local` / `Admin123!` for admin features

3. **API login** (for Swagger or curl):

   ```bash
   curl -X POST http://localhost:3000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"demo@ligamatch.local","password":"Demo123!"}'
   ```

   Use the returned `token` in the `Authorization: Bearer <token>` header for protected endpoints.

### Notifications API (CURL)

Replace `$TOKEN` with the token from the login response.

```bash
# List notifications (inbox)
curl -s -H "Authorization: Bearer $TOKEN" "http://localhost:3000/api/notifications?limit=20"

# List only unread
curl -s -H "Authorization: Bearer $TOKEN" "http://localhost:3000/api/notifications?unreadOnly=true"

# Mark one as read
curl -s -X PATCH -H "Authorization: Bearer $TOKEN" "http://localhost:3000/api/notifications/{NOTIFICATION_ID}/read"

# Mark all as read
curl -s -X PATCH -H "Authorization: Bearer $TOKEN" "http://localhost:3000/api/notifications/read-all"
```

### Messages API (CURL)

```bash
# List users you can message (same tournament)
curl -s -H "Authorization: Bearer $TOKEN" "http://localhost:3000/api/messages/related-users"

# List your conversations
curl -s -H "Authorization: Bearer $TOKEN" "http://localhost:3000/api/messages/conversations"

# Start or get a 1:1 conversation (replace OTHER_USER_ID with a UUID from related-users)
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"otherUserId":"OTHER_USER_ID"}' "http://localhost:3000/api/messages/conversations"

# Get messages in a conversation (replace CONVERSATION_ID with the conversation id)
curl -s -H "Authorization: Bearer $TOKEN" "http://localhost:3000/api/messages/conversations/CONVERSATION_ID/messages?limit=50"

# Send a message in a conversation
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"body":"Hello, this is a test message."}' "http://localhost:3000/api/messages/conversations/CONVERSATION_ID/messages"

# Send a message to all teams in a tournament (tournament admin only; replace TOURNAMENT_ID)
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"body":"Message to all teams in this tournament."}' "http://localhost:3000/api/tournaments/TOURNAMENT_ID/messages/broadcast"

# Send to specific teams only (optional teamIds array)
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"body":"Message for selected teams.","teamIds":["TEAM_UUID_1","TEAM_UUID_2"]}' "http://localhost:3000/api/tournaments/TOURNAMENT_ID/messages/broadcast"
```

### Perfiles

No hay registro abierto: el Super Admin crea las cuentas en **Panel → Usuarios** y asigna torneos y equipos. Una persona puede tener varios perfiles.

| Perfil | Rol | Puede |
| --- | --- | --- |
| Super Admin | `system_admin` | Todo: crear torneos y cuentas, y lo que puede cada uno de los otros perfiles |
| Admin | `tournament_admin` | Administrar solo sus torneos: equipos, partidos, arbitraje, sanciones y aprobaciones |
| Encargado de Equipo | `team_admin` | Logo, datos y sedes de su equipo; programar sus partidos de local. Jugadores y cuerpo técnico quedan por aprobar |
| Arbitraje | `referee` | Ver los partidos que tiene asignados |

- **Programación**: el admin pone una fecha y hora límite por jornada. El encargado local pone la fecha hasta ese límite; si el partido ya tenía fecha, el cambio espera la aprobación del admin.
- **Sanciones**: las públicas salen en la página del torneo solo a quien inició sesión; las privadas solo las ven los administradores y el encargado del equipo sancionado.
- **Ver como**: el Super Admin puede usar la app con la cuenta de otra persona (menú de usuario o Usuarios). Dura una hora como máximo y no da acceso a sus mensajes, su contraseña ni sus datos de perfil. Los cambios que haga son reales.
- **Datos de prueba**: en **Ver como**, el Super Admin crea, reinicia o borra equipos, partidos y una cuenta por perfil, a la que entra con un clic. Van en un torneo privado aparte o dentro de un torneo que ya existe y aún no tiene partidos, sin cambiar los datos de ese torneo (`lib/api/demo`). Se reconocen por ids fijos, así que borrarlos no toca otros torneos.

## Comandos

```bash
npm run dev          # app + API en http://localhost:3000 (Swagger: /api/documentation)
npm run build        # build de producción (también revisa tipos y lint)
npm start            # sirve el build
npm run typecheck    # tsc
npm run lint         # next lint
npm test             # Vitest (api + web)
npm run e2e          # Playwright, con la base reiniciada
npm run db:reset     # Postgres local desde cero con datos de prueba
```

## Estructura

```
ligamatch/
├── app/                       # Rutas de Next.js
│   ├── api/[...ruta]/route.ts # Pasa /api/* a la API (Hapi) sin abrir otro puerto
│   ├── layout.tsx, providers.tsx
│   └── dashboard/, login/, teams/[id]/, tournaments/[slugOrId]/, …
├── lib/
│   ├── api/                   # API: auth, torneos, equipos, partidos, mensajes, modelos (Objection), servicios
│   ├── web/                   # Pantallas (components/), cliente de la API, i18n, Redux, navegacion.tsx
│   ├── db.ts, db-config.ts    # Conexión (knex)
│   └── environment.ts
├── db/                        # knexfile, migraciones/, seeds/
├── e2e/                       # Pruebas Playwright (*.e2e.ts)
├── public/                    # Logo y archivos estáticos
├── docs/                      # STORAGE.md
├── scripts/dev-db.sh          # Postgres local
├── next.config.ts, eslint.config.mjs, vitest.config.ts, playwright.config.ts
└── package.json
```

## Archivos subidos

Fotos y documentos de jugadores van a **Supabase Storage** (bucket privado `jugadores`) y los logos/fondos de torneo al bucket público `torneos`, si están `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`. Con `CLOUDINARY_URL`, las imágenes van a Cloudinary. Sin ninguno, se guardan en `uploads/` (solo desarrollo). Ver [docs/STORAGE.md](docs/STORAGE.md).

## Adding Domain Logic

- **API**: rutas en `lib/api/[dominio]/`, p. ej. `lib/api/users/userRoutes.ts` (se registran en `lib/api/index.ts`)
- **Web**: pantallas en `lib/web/components/` y su ruta en `app/<ruta>/page.tsx`
- **Database**: Create migrations with `npm run db:migrate:make:schema`

## Database Migrations

```bash
# Create schema migration
npm run db:migrate:make:schema

# Create data migration (staging/production only)
npm run db:migrate:make:data

# Run migrations
npm run db:migrate

# Rollback
npm run db:rollback
```
