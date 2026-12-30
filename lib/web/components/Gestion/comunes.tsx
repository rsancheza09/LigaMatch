import { Box, Paper, Typography } from '@mui/material';
import { type ReactNode, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** Ejecuta una acción de la API guardando si está en curso y el mensaje de error. */
export function useAccion() {
  const { t } = useTranslation();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const ejecutar = useCallback(
    async (accion: () => Promise<void>): Promise<boolean> => {
      setOcupado(true);
      setError('');
      try {
        await accion();
        return true;
      } catch (err) {
        setError(err instanceof Error && err.message ? err.message : t('gestion.error'));
        return false;
      } finally {
        setOcupado(false);
      }
    },
    [t]
  );
  return { ocupado, error, setError, ejecutar };
}

/** Fechas en el idioma de la persona y su hora local. */
export function useFechas() {
  const { i18n } = useTranslation();
  const idioma = i18n.language.startsWith('es') ? 'es-CR' : 'en-US';
  return {
    fechaHora: (d: string | null | undefined) =>
      d ? new Date(d).toLocaleString(idioma, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—',
    /** Para fechas sin hora (YYYY-MM-DD): no se convierten de zona horaria. */
    fecha: (d: string) => {
      const [y, m, dia] = d.split('-').map(Number);
      return new Date(y, m - 1, dia).toLocaleDateString(idioma, { day: 'numeric', month: 'short', year: 'numeric' });
    },
    monto: (n: number | string | null) => (n == null ? '—' : `₡${Number(n).toLocaleString(idioma)}`),
  };
}

type SeccionProps = { icono: ReactNode; titulo: string; ayuda?: string; accion?: ReactNode; error?: string; children: ReactNode };

export const Seccion = ({ icono, titulo, ayuda, accion, error, children }: SeccionProps) => (
  <Paper elevation={0} sx={{ p: { xs: 2, sm: 3 }, mt: 3, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: ayuda ? 0.5 : 2, flexWrap: 'wrap', '& > svg': { color: 'secondary.main' } }}>
      {icono}
      <Typography variant="h6" fontWeight={600} sx={{ flex: 1 }}>
        {titulo}
      </Typography>
      {accion}
    </Box>
    {ayuda && (
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {ayuda}
      </Typography>
    )}
    {error && (
      <Typography role="alert" variant="body2" color="error" sx={{ mb: 2 }}>
        {error}
      </Typography>
    )}
    {children}
  </Paper>
);
