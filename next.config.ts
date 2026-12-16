import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // La API (Hapi + knex) corre en Node tal cual, sin empaquetar: usa módulos nativos (bcrypt, pg) y lee archivos de node_modules (Swagger UI).
  serverExternalPackages: [
    "@hapi/hapi", "@hapi/inert", "@hapi/vision", "hapi-swagger", "knex", "objection", "pg",
    "bcrypt", "pino", "pino-pretty", "cloudinary", "nodemailer", "openai",
  ],
  outputFileTracingIncludes: { "/api/**": ["./node_modules/swagger-ui-dist/**"] },
};

export default nextConfig;
