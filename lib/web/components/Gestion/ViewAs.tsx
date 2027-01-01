import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItemButton, ListItemText, MenuItem, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { deleteDemo, getDemo, getUserOptions, listUsers, resetDemo, viewAsUser, type DatosPrueba, type OpcionesUsuario, type Perfil, type Usuario } from '@shared/api/administracion';
import type { AuthUser } from '@shared/store/slices/authSlice';
import { empezarVerComo, volverASesionPropia } from '@shared/store/slices/authSlice';
import { useAccion } from './comunes';

const PERFILES: Perfil[] = ['tournament_admin', 'team_admin', 'referee'];

/** El super admin elige un perfil y una cuenta para usar la app como la ve esa persona. */
export const ViewAsDialog = ({ onClose, tournamentId }: { onClose: (cambioDemo: boolean) => void; tournamentId?: string }) => {
  const { t } = useTranslation();
  const [perfil, setPerfil] = useState<Perfil>('tournament_admin');
  const [usuarios, setUsuarios] = useState<Usuario[] | null>(null);
  const [demo, setDemo] = useState<DatosPrueba | null>(null);
  const [torneos, setTorneos] = useState<OpcionesUsuario['tournaments']>([]);
  /** Torneo elegido para los datos de prueba; vacío es uno aparte. */
  const [destino, setDestino] = useState(tournamentId ?? '');
  const [cambioDemo, setCambioDemo] = useState(false);
  const cerrar = () => onClose(cambioDemo);
  const [confirmar, setConfirmar] = useState<'demoReset' | 'demoDelete' | null>(null);
  const { ocupado, error, setError, ejecutar } = useAccion();

  useEffect(() => {
    Promise.all([listUsers(), getDemo(), getUserOptions()])
      .then(([cuentas, datos, opciones]) => {
        setUsuarios(cuentas);
        setDemo(datos);
        setTorneos(opciones.tournaments.filter((x) => !datos.tournament?.separate || x.id !== datos.tournament.id));
        if (datos.tournament?.separate && datos.tournament.id === tournamentId) setDestino('');
        else if (!tournamentId && datos.tournament && !datos.tournament.separate) setDestino(datos.tournament.id);
      })
      .catch((e: Error) => {
        setUsuarios([]);
        setError(e.message);
      });
  }, [setError, tournamentId]);

  const cuentas = usuarios?.filter(
    (u) => u.isActive && u.roles.includes(perfil) && !u.roles.includes('system_admin') && !demo?.accounts.some((c) => c.id === u.id)
  );
  const entrar = (id: string, ruta?: string) => ejecutar(async () => empezarVerComo(await viewAsUser(id), ruta));
  const reiniciar = () => 
    ejecutar(async () => {
      setDemo(await resetDemo(destino || undefined));
      setCambioDemo(true);
    });
  const borrar = () =>
    ejecutar(async () => {
      await deleteDemo();
      setCambioDemo(true);
      setDemo({ tournament: null, accounts: [] });
    });
  const enDestino = (demo?.tournament && !demo.tournament.separate ? demo.tournament.id : '') === destino;
  const accionReinicio = enDestino ? 'viewAs.demoReset' : 'viewAs.demoMove';
  const hayDemo = !!demo && (!!demo.tournament || demo.accounts.length > 0);

  return (
    <Dialog open onClose={cerrar} maxWidth="sm" fullWidth>
      <DialogTitle>{t('viewAs.title')}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('viewAs.help')}</Typography>
        {error && <Typography role="alert" variant="body2" color="error" sx={{ mb: 2 }}>{error}</Typography>}
        {demo && (
          <Box role="group" aria-label={t('viewAs.demoTitle')} sx={{ p: 2, mb: 3, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
            <Typography variant="subtitle1" component="h3" fontWeight={600}>{t('viewAs.demoTitle')}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{hayDemo ? t('viewAs.demoReady', { name: demo.tournament?.name ?? '—' }) : t('viewAs.demoMissing')}</Typography>
            {hayDemo && (
              <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1 }}>
                {demo.accounts.map((c) => (
                  <Button key={c.id} variant="contained" disabled={ocupado} onClick={() => entrar(c.id, demo.tournament && c.role === 'tournament_admin' ? `/tournaments/${demo.tournament.slug}` : undefined)} sx={{ flex: 1, textTransform: 'none' }}>
                    {t(`users.role.${c.role}`)}
                  </Button>
                ))}
              </Box>
            )}
            <TextField
              select
              fullWidth
              size="small"
              label={t('viewAs.demoTarget')}
              value={destino}
              disabled={ocupado || !!confirmar}
              onChange={(e) => setDestino(e.target.value)}
              helperText={destino ? t('viewAs.demoTargetHelp') : undefined}
              sx={{ mt: hayDemo ? 2 : 0 }}
              slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
            >
              <MenuItem value="">{t('viewAs.demoSeparate')}</MenuItem>
              {torneos.map((x) => (
                <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>
              ))}
            </TextField>
            {!hayDemo && <Button variant="contained" disabled={ocupado} onClick={reiniciar} sx={{ mt: 1.5 }}>{t('viewAs.demoCreate')}</Button>}
            {hayDemo && !confirmar && (
              <Box sx={{ mt: 1.5, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                <Button size="small" disabled={ocupado} onClick={() => setConfirmar('demoReset')}>{t(accionReinicio)}</Button>
                <Button size="small" color="error" disabled={ocupado} onClick={() => setConfirmar('demoDelete')}>{t('viewAs.demoDelete')}</Button>
              </Box>
            )}
            {hayDemo && confirmar && (
              <Box sx={{ mt: 1.5 }}>
                <Typography variant="body2">{t(`viewAs.${confirmar}Confirm`)}</Typography>
                <Button
                  size="small"
                  color={confirmar === 'demoDelete' ? 'error' : 'primary'}
                  disabled={ocupado}
                  onClick={async () => {
                    await (confirmar === 'demoDelete' ? borrar() : reiniciar());
                    setConfirmar(null);
                  }}
                >
                  {t(confirmar === 'demoReset' ? accionReinicio : 'viewAs.demoDelete')}
                </Button>
                <Button size="small" color="inherit" disabled={ocupado} onClick={() => setConfirmar(null)}>{t('gestion.cancel')}</Button>
              </Box>
            )}
          </Box>
        )}
        <Typography variant="subtitle1" component="h3" fontWeight={600} sx={{ mb: 1 }}>{t('viewAs.others')}</Typography>
        <ToggleButtonGroup exclusive fullWidth size="small" color="primary" value={perfil} onChange={(_, p: Perfil | null) => p && setPerfil(p)}>
          {PERFILES.map((p) => (
            <ToggleButton key={p} value={p} sx={{ textTransform: 'none' }}>{t(`users.role.${p}`)}</ToggleButton>
          ))}
        </ToggleButtonGroup>
        {cuentas?.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>{t('viewAs.empty')}</Typography>}
        <List>
          {cuentas?.map((u) => (
            <ListItemButton key={u.id} disabled={ocupado} onClick={() => entrar(u.id)}>
              <ListItemText primary={u.name || u.email} secondary={u.name ? u.email : undefined} />
              <VisibilityIcon color="action" fontSize="small" />
            </ListItemButton>
          ))}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={cerrar}>{t('gestion.cancel')}</Button>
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
