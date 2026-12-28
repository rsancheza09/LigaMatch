/**
 * Patrón seguro para contraseñas:
 * - Mínimo 8 caracteres
 * - Al menos una mayúscula
 * - Al menos una minúscula
 * - Al menos un número
 * - Al menos un carácter especial (!@#$%^&*()_+-=[]{}|;:,.<>?)
 */
const MIN_LENGTH = 8;
const HAS_UPPERCASE = /[A-Z]/;
const HAS_LOWERCASE = /[a-z]/;
const HAS_NUMBER = /\d/;
const HAS_SPECIAL = /[!@#$%^&*()_+\-=[\]{}|;:,.<>?]/;

export type PasswordValidation = {
  isValid: boolean;
  minLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
};

export function validatePassword(password: string): PasswordValidation {
  return {
    minLength: password.length >= MIN_LENGTH,
    hasUppercase: HAS_UPPERCASE.test(password),
    hasLowercase: HAS_LOWERCASE.test(password),
    hasNumber: HAS_NUMBER.test(password),
    hasSpecial: HAS_SPECIAL.test(password),
    isValid:
      password.length >= MIN_LENGTH &&
      HAS_UPPERCASE.test(password) &&
      HAS_LOWERCASE.test(password) &&
      HAS_NUMBER.test(password) &&
      HAS_SPECIAL.test(password),
  };
}

/** Contraseña al azar que cumple el patrón, sin caracteres que se confunden al dictarla (0/O, 1/l/I). */
export function generarContrasena(): string {
  const grupos = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghjkmnpqrstuvwxyz', '23456789', '!#%*+-='];
  const azar = (n: number) => {
    const tope = 2 ** 32 - (2 ** 32 % n);
    let v: number;
    do v = crypto.getRandomValues(new Uint32Array(1))[0];
    while (v >= tope);
    return v % n;
  };
  const uno = (s: string) => s[azar(s.length)];
  const letras = [...grupos.map(uno), ...Array.from({ length: 8 }, () => uno(grupos.slice(0, 3).join('')))];
  for (let i = letras.length - 1; i > 0; i--) {
    const j = azar(i + 1);
    [letras[i], letras[j]] = [letras[j], letras[i]];
  }
  return letras.join('');
}
