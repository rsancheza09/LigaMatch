import { Box, Button, TextField, Typography } from '@mui/material';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changePassword } from '@shared/api/auth';
import { validatePassword } from '@shared/utils/passwordValidation';

const VACIO = { actual: '', nueva: '', repetida: '' };

export const ChangePasswordForm = () => {
  const { t } = useTranslation();
  const [datos, setDatos] = useState(VACIO);
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const mala = !!datos.nueva && !validatePassword(datos.nueva).isValid;
  const distinta = !!datos.repetida && datos.repetida !== datos.nueva;

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setEstado(null);
    try {
      await changePassword(datos.actual, datos.nueva);
      setDatos(VACIO);
      setEstado({ ok: true, texto: t('auth.profile.passwordChanged') });
    } catch (err) {
      setEstado({ ok: false, texto: err instanceof Error ? err.message : t('auth.profile.error') });
    } finally {
      setGuardando(false);
    }
  };
  const campo = (clave: keyof typeof VACIO, label: string, extra = {}) => (
    <TextField
      type="password"
      size="small"
      label={label}
      value={datos[clave]}
      autoComplete={clave === 'actual' ? 'current-password' : 'new-password'}
      onChange={(e) => setDatos({ ...datos, [clave]: e.target.value })}
      {...extra}
    />
  );

  return (
    <Box component="form" onSubmit={guardar} sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
      {estado && <Typography role="status" variant="body2" color={estado.ok ? 'success.main' : 'error'}>{estado.texto}</Typography>}
      {campo('actual', t('auth.profile.currentPassword'))}
      {campo('nueva', t('auth.resetPassword.password'), { error: mala, helperText: t('users.passwordRules') })}
      {campo('repetida', t('auth.resetPassword.confirmPassword'), {
        error: distinta,
        helperText: distinta ? t('auth.resetPassword.passwordMismatch') : undefined,
      })}
      <Button type="submit" variant="outlined" disabled={guardando || !datos.actual || !datos.nueva || mala || datos.nueva !== datos.repetida}>
        {t('auth.profile.changePassword')}
      </Button>
    </Box>
  );
};
