/**
 * Cuenta de super admin para desarrollo. Se define solo en .env.local (nunca en el repositorio):
 * con ella `npm run db:seed` crea el usuario y `npm run dev` entra sin pedir la contraseña.
 */
export type CredencialesLocales = { email: string; password: string };

/** null fuera de `next dev`: el sitio publicado nunca ingresa solo, aunque alguien defina las variables ahí. */
export function credencialesLocales(): CredencialesLocales | null {
  if (process.env.NODE_ENV !== 'development' || process.env.VERCEL) return null;
  const email = process.env.ADMIN_LOCAL_EMAIL;
  const password = process.env.ADMIN_LOCAL_PASSWORD;
  return email && password ? { email, password } : null;
}

/** `next dev` también escucha en la red local: solo se ingresa si la página se abrió en esta misma máquina. */
export function esHostLocal(hostname: string): boolean {
  return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname);
}
