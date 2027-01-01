import { expect, test } from 'vitest';
import { filiales, nombreEnTorneo, tipoDeDocumento } from './filiales';

test('el equipo lleva el nombre de la filial una sola vez', () => {
  const [palmares] = filiales();
  expect(nombreEnTorneo(palmares, 'U11')).toBe('LDA Palmares U11');
  expect(nombreEnTorneo(palmares, 'LDA Palmares Élite')).toBe('LDA Palmares Élite');
});

test('el tipo de documento solo se indica cuando no hay duda', () => {
  expect(tipoDeDocumento('2-0900-0123')).toBe('cedula_nacional');
  expect(tipoDeDocumento('155812345678')).toBe('dimex');
  expect(tipoDeDocumento('AB12345')).toBeNull();
  expect(tipoDeDocumento(null)).toBeNull();
});
