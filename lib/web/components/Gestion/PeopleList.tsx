import { Box, Button, Chip, TextField, Typography } from '@mui/material';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Persona } from '@shared/api/administracion';
import { useAccion } from './comunes';

type Props = {
  titulo: string;
  vacio: string;
  personas: Persona[];
  /** Sin estas acciones la lista es solo de lectura. */
  onAdd?: (email: string) => Promise<void>;
  onRemove?: (userId: string) => Promise<void>;
};

/** Personas con un perfil asignado; se agregan por el correo de una cuenta que ya existe. */
export const PeopleList = ({ titulo, vacio, personas, onAdd, onRemove }: Props) => {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const { ocupado, error, ejecutar } = useAccion();

  const agregar = async (e: FormEvent) => {
    e.preventDefault();
    if (onAdd && (await ejecutar(() => onAdd(email.trim())))) setEmail('');
  };

  return (
    <Box sx={{ mb: 2 }}>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>{titulo}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1 }}>
        {personas.length === 0 && <Typography variant="body2" color="text.secondary">{vacio}</Typography>}
        {personas.map((p) => (
          <Chip
            key={p.id}
            label={p.name ? `${p.name} (${p.email})` : p.email}
            onDelete={onRemove && !ocupado ? () => ejecutar(() => onRemove(p.id)) : undefined}
          />
        ))}
      </Box>
      {onAdd && (
        <Box component="form" onSubmit={agregar} sx={{ display: 'flex', gap: 1 }}>
          <TextField
            size="small"
            type="email"
            required
            label={t('staff.email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            sx={{ flex: 1, maxWidth: 340 }}
          />
          <Button type="submit" variant="outlined" disabled={ocupado}>{t('staff.add')}</Button>
        </Box>
      )}
      {error && <Typography role="alert" variant="body2" color="error" sx={{ mt: 1 }}>{error}</Typography>}
    </Box>
  );
};
