import { generarContrasena, validatePassword } from './passwordValidation';

describe('generarContrasena', () => {
  it('siempre cumple las reglas de la contraseña', () => {
    for (let i = 0; i < 200; i++) expect(validatePassword(generarContrasena()).isValid).toBe(true);
  });
});
