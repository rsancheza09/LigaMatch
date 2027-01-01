import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItemButton, ListItemText, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { listUsers, viewAsUser, type Perfil, type Usuario } from '@shared/api/administracion';
import type { AuthUser } from '@shared/store/slices/authSlice';
import { empezarVerComo, volverASesionPropia } from '@shared/store/slices/authSlice';
import { useAccion } from './comunes';

const PERFILES: Perfil[] = ['tournament_admin', 'team_admin', 'referee'];

/** El super admin elige un perfil y una cuenta para usar la app como la ve esa persona. */
export const ViewAsDialog = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation();
  const [perfil, setPerfil] = useState<Perfil>('tournament_admin');
  const [usuarios, setUsuarios] = useState<Usuario[] | null>(null);
  const { ocupado, error, setError, ejecutar } = useAccion();

  useEffect(() => {
    listUsers()
      .then(setUsuarios)
      .catch((e: Error) => {
        setUsuarios([]);
        setError(e.message);
      });
  }, [setError]);

  const cuentas = usuarios?.filter((u) => u.isActive && u.roles.includes(perfil) && !u.roles.includes('system_admin'));

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t('viewAs.title')}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('viewAs.help')}</Typography>
        {error && <Typography role="alert" variant="body2" color="error" sx={{ mb: 2 }}>{error}</Typography>}
        <ToggleButtonGroup exclusive fullWidth size="small" color="primary" value={perfil} onChange={(_, p: Perfil | null) => p && setPerfil(p)}>
          {PERFILES.map((p) => (
            <ToggleButton key={p} value={p} sx={{ textTransform: 'none' }}>{t(`users.role.${p}`)}</ToggleButton>
          ))}
        </ToggleButtonGroup>
        {cuentas?.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>{t('viewAs.empty')}</Typography>}
        <List>
          {cuentas?.map((u) => (
            <ListItemButton key={u.id} disabled={ocupado} onClick={() => ejecutar(async () => empezarVerComo(await viewAsUser(u.id)))}>
              <ListItemText primary={u.name || u.email} secondary={u.name ? u.email : undefined} />
              <VisibilityIcon color="action" fontSize="small" />
            </ListItemButton>
          ))}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('gestion.cancel')}</Button>
      </DialogActions>
    </Dialog>
  );
};

/** Franja fija mientras se ve la app como otra persona. */
export const ViewAsBanner = ({ user }: { user: AuthUser }) => {
  const { t } = useTranslation();
  const perfiles = (user.roles ?? []).map((r) => t(`users.role.${r}`)).join(', ');
  return (
    <Box role="status" sx={{ bgcolor: 'warning.light', color: 'rgba(0,0,0,0.87)', px: 2, py: 0.75, display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
      <VisibilityIcon fontSize="small" />
      <Typography variant="body2" sx={{ flex: 1, minWidth: 220 }}>
        <strong>{t('viewAs.banner', { name: user.name || user.email })}</strong>
        {perfiles && ` (${perfiles})`}. {t('viewAs.realChanges')}
      </Typography>
      <Button size="small" color="inherit" variant="outlined" onClick={volverASesionPropia} sx={{ textTransform: 'none' }}>
        {t('viewAs.back')}
      </Button>
    </Box>
  );
};
