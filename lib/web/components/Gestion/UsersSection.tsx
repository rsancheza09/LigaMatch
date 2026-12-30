import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import {
  createUser,
  getUserOptions,
  listUsers,
  updateUser,
  viewAsUser,
  type OpcionesUsuario,
  type Perfil,
  type Usuario,
} from '@shared/api/administracion';
import type { RootState } from '@shared/store';
import { empezarVerComo } from '@shared/store/slices/authSlice';
import { generarContrasena, validatePassword } from '@shared/utils/passwordValidation';
import { Seccion, useAccion } from './comunes';

const PERFILES: Perfil[] = ['tournament_admin', 'team_admin', 'referee'];
type Formulario = {
  id?: string;
  esSuper: boolean;
  email: string;
  name: string;
  password: string;
  roleNames: Perfil[];
  adminTournamentIds: string[];
  refereeTournamentIds: string[];
  teamIds: string[];
};
const NUEVO: Omit<Formulario, 'password'> = {
  esSuper: false,
  email: '',
  name: '',
  roleNames: [],
  adminTournamentIds: [],
  refereeTournamentIds: [],
  teamIds: [],
};

/** Cuentas de Admin, Encargado de Equipo y Arbitraje. Solo la ve el super admin. */
export const UsersSection = () => {
  const { t } = useTranslation();
  const miId = useSelector((s: RootState) => s.auth.user?.id);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [opciones, setOpciones] = useState<OpcionesUsuario>({ tournaments: [], teams: [] });
  const [buscar, setBuscar] = useState('');
  const [form, setForm] = useState<Formulario | null>(null);
  const [creada, setCreada] = useState<{ email: string; password: string } | null>(null);
  const { ocupado, error, setError, ejecutar } = useAccion();

  useEffect(() => {
    Promise.all([listUsers(), getUserOptions()])
      .then(([u, o]) => {
        setUsuarios(u);
        setOpciones(o);
      })
      .catch((e: Error) => setError(e.message));
  }, [setError]);

  const torneo = useMemo(() => new Map(opciones.tournaments.map((x) => [x.id, x.name])), [opciones]);
  const equipo = useMemo(
    () => new Map(opciones.teams.map((x) => [x.id, `${x.name} (${torneo.get(x.tournamentId) ?? '—'})`])),
    [opciones, torneo]
  );
  const visibles = usuarios.filter((u) => `${u.name ?? ''} ${u.email}`.toLowerCase().includes(buscar.trim().toLowerCase()));

  const abrir = (f: Formulario) => {
    setError('');
    setCreada(null);
    setForm(f);
  };
  const cambiar = (c: Partial<Formulario>) => setForm((f) => f && { ...f, ...c });
  const reemplazar = (u: Usuario) => setUsuarios((prev) => prev.map((x) => (x.id === u.id ? u : x)));

  const guardar = () =>
    ejecutar(async () => {
      if (!form) return;
      const tiene = (p: Perfil) => form.roleNames.includes(p);
      const datos = {
        name: form.name.trim(),
        roleNames: form.roleNames,
        // Los torneos que creó el super admin no se tocan si no tiene además el perfil de Admin.
        ...(tiene('tournament_admin') && { adminTournamentIds: form.adminTournamentIds }),
        ...(tiene('referee') && { refereeTournamentIds: form.refereeTournamentIds }),
        ...(tiene('team_admin') && { teamIds: form.teamIds }),
        ...(form.password && { password: form.password }),
      };
      if (form.id) reemplazar(await updateUser(form.id, datos));
      else {
        const nuevo = await createUser({ ...datos, email: form.email.trim() });
        setUsuarios((prev) => [nuevo, ...prev]);
      }
      if (form.password) setCreada({ email: form.email.trim(), password: form.password });
      setForm(null);
    });

  const asignar = (perfil: Perfil, campo: 'adminTournamentIds' | 'refereeTournamentIds' | 'teamIds', nombres: Map<string, string>) =>
    form?.roleNames.includes(perfil) && (
      <Autocomplete
        multiple
        options={[...nombres.keys()]}
        value={form[campo]}
        getOptionLabel={(id) => nombres.get(id) ?? '—'}
        renderOption={({ key: _, ...props }, id) => <li key={id} {...props}>{nombres.get(id)}</li>}
        onChange={(_, ids) => cambiar({ [campo]: ids })}
        renderInput={(p) => <TextField {...p} label={t(`users.assign.${perfil}`)} />}
      />
    );

  const passwordMala = !!form?.password && !validatePassword(form.password).isValid;

  return (
    <Seccion
      icono={<ManageAccountsIcon />}
      titulo={t('users.title')}
      ayuda={t('users.help')}
      error={form ? '' : error}
      accion={
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => abrir({ ...NUEVO, password: generarContrasena() })}>
          {t('users.create')}
        </Button>
      }
    >
      {creada && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setCreada(null)}>
          {t('users.credentials')}
          <Box component="pre" sx={{ m: 0, mt: 1, fontFamily: 'monospace', userSelect: 'all' }}>
            {`${creada.email}\n${creada.password}`}
          </Box>
        </Alert>
      )}
      <TextField size="small" label={t('users.search')} value={buscar} onChange={(e) => setBuscar(e.target.value)} sx={{ mb: 2, minWidth: 260 }} />
      <TableContainer>
        <Table size="small" sx={{ minWidth: 640 }}>
          <TableHead>
            <TableRow>
              <TableCell>{t('users.user')}</TableCell>
              <TableCell>{t('users.profiles')}</TableCell>
              <TableCell>{t('users.assigned')}</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {visibles.map((u) => (
              <TableRow key={u.id} sx={{ opacity: u.isActive ? 1 : 0.55 }}>
                <TableCell>
                  <Typography variant="body2" fontWeight={600}>{u.name || u.email}</Typography>
                  {u.name && <Typography variant="caption" color="text.secondary">{u.email}</Typography>}
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                    {u.roles.map((r) => (
                      <Chip key={r} size="small" color={r === 'system_admin' ? 'primary' : 'default'} label={t(`users.role.${r}`)} />
                    ))}
                    {!u.isActive && <Chip size="small" color="error" variant="outlined" label={t('users.inactive')} />}
                  </Box>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" color="text.secondary">
                    {[
                      ...new Set([
                        ...[...u.adminTournamentIds, ...u.refereeTournamentIds].map((id) => torneo.get(id)),
                        ...u.teamIds.map((id) => equipo.get(id)),
                      ]),
                    ]
                      .filter(Boolean)
                      .join(', ') || '—'}
                  </Typography>
                </TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  {u.isActive && !u.roles.includes('system_admin') && (
                    <Button size="small" disabled={ocupado} onClick={() => ejecutar(async () => empezarVerComo(await viewAsUser(u.id)))}>
                      {t('viewAs.title')}
                    </Button>
                  )}
                  <Button
                    size="small"
                    onClick={() =>
                      abrir({
                        ...u,
                        esSuper: u.roles.includes('system_admin'),
                        name: u.name ?? '',
                        password: '',
                        roleNames: PERFILES.filter((p) => u.roles.includes(p)),
                      })
                    }
                  >
                    {t('users.edit')}
                  </Button>
                  {u.id !== miId && (
                    <Button
                      size="small"
                      color={u.isActive ? 'error' : 'success'}
                      disabled={ocupado}
                      onClick={() => ejecutar(async () => reemplazar(await updateUser(u.id, { isActive: !u.isActive })))}
                    >
                      {t(u.isActive ? 'users.disable' : 'users.enable')}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={!!form} onClose={() => setForm(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{t(form?.id ? 'users.edit' : 'users.create')}</DialogTitle>
        {form && (
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, '&&': { pt: 1 } }}>
            {error && <Typography role="alert" variant="body2" color="error">{error}</Typography>}
            <TextField label={t('users.email')} type="email" value={form.email} disabled={!!form.id} onChange={(e) => cambiar({ email: e.target.value })} required />
            <TextField label={t('users.name')} value={form.name} onChange={(e) => cambiar({ name: e.target.value })} />
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
              <TextField
                label={t(form.id ? 'users.newPassword' : 'users.password')}
                value={form.password}
                onChange={(e) => cambiar({ password: e.target.value })}
                error={passwordMala}
                helperText={t(passwordMala ? 'users.passwordRules' : 'users.passwordHelp')}
                autoComplete="off"
                sx={{ flex: 1 }}
                required={!form.id}
              />
              <Button onClick={() => cambiar({ password: generarContrasena() })} sx={{ mt: 1 }}>{t('users.generate')}</Button>
            </Box>
            <Box>
              <Typography variant="subtitle2">{t('users.profiles')}</Typography>
              {form.esSuper && <Typography variant="body2" color="text.secondary">{t('users.superAdminNote')}</Typography>}
              {PERFILES.map((p) => (
                <FormControlLabel
                  key={p}
                  label={t(`users.role.${p}`)}
                  control={
                    <Checkbox
                      checked={form.roleNames.includes(p)}
                      onChange={(_, si) => cambiar({ roleNames: si ? [...form.roleNames, p] : form.roleNames.filter((x) => x !== p) })}
                    />
                  }
                />
              ))}
            </Box>
            {asignar('tournament_admin', 'adminTournamentIds', torneo)}
            {asignar('team_admin', 'teamIds', equipo)}
            {asignar('referee', 'refereeTournamentIds', torneo)}
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setForm(null)}>{t('gestion.cancel')}</Button>
          <Button
            variant="contained"
            onClick={guardar}
            disabled={
              ocupado ||
              !form?.email.trim() ||
              passwordMala ||
              (!form.id && !form.password) ||
              (!form.esSuper && form.roleNames.length === 0)
            }
          >
            {t('gestion.save')}
          </Button>
        </DialogActions>
      </Dialog>
    </Seccion>
  );
};
