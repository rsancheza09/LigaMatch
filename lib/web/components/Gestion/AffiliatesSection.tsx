import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import HubIcon from '@mui/icons-material/Hub';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  listAffiliatePlayers,
  listAffiliates,
  listAffiliateTeams,
  registerAffiliateTeam,
  type CargaFilial,
  type EquipoFilial,
  type Filial,
  type JugadorFilial,
} from '@shared/api/administracion';
import { useNavigate } from '@shared/navegacion';
import type { Tournament } from '@shared/api/tournaments';
import { Seccion, useAccion, useFechas } from './comunes';

type Torneo = Pick<Tournament, 'id' | 'name' | 'status'>;

/** Filiales de LDA y sus equipos, para incluirlos en un torneo con sus jugadores. Solo la ve el super admin. */
export const AffiliatesSection = ({ tournaments }: { tournaments: Torneo[] }) => {
  const { t } = useTranslation();
  const [filiales, setFiliales] = useState<Filial[]>([]);
  const { error, setError } = useAccion();

  useEffect(() => {
    listAffiliates().then(setFiliales).catch((e: Error) => setError(e.message));
  }, [setError]);

  return (
    <Box>
      <Typography variant="h4" component="h1" color="primary.main" fontWeight={700} sx={{ mb: 1 }}>{t('affiliates.title')}</Typography>
      <Typography variant="body1" color="text.secondary">{t('affiliates.help')}</Typography>
      {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      {filiales.map((f) => <EquiposDeFilial key={f.key} filial={f} tournaments={tournaments} />)}
    </Box>
  );
};

const EquiposDeFilial = ({ filial, tournaments }: { filial: Filial; tournaments: Torneo[] }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [equipos, setEquipos] = useState<EquipoFilial[] | null>(null);
  const [elegido, setElegido] = useState<EquipoFilial | null>(null);
  const [carga, setCarga] = useState<(CargaFilial & { tournamentName: string }) | null>(null);
  const { ocupado, error, ejecutar } = useAccion();

  const leer = useCallback(() => ejecutar(async () => setEquipos(await listAffiliateTeams(filial.key))), [ejecutar, filial.key]);
  useEffect(() => {
    void leer();
  }, [leer]);

  const inscribir = async (equipo: EquipoFilial, torneo: { id: string; name: string }) => {
    const r = await registerAffiliateTeam(filial.key, equipo.id, torneo.id);
    setCarga({ ...r, tournamentName: torneo.name });
    setElegido(null);
    if (r.created) {
      const inscripcion = { teamId: r.teamId, tournamentId: torneo.id, tournamentName: torneo.name };
      setEquipos((prev) => prev && prev.map((e) => (e.id === equipo.id ? { ...e, registrations: [...e.registrations, inscripcion] } : e)));
    }
  };

  return (
    <Seccion icono={<HubIcon />} titulo={filial.name}>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} action={!equipos && <Button color="inherit" size="small" onClick={leer}>{t('affiliates.retry')}</Button>}>
          {error}
        </Alert>
      )}
      {carga && (
        <Alert
          severity={carga.skipped.length || carga.missing.length ? 'warning' : 'success'}
          sx={{ mb: 2 }}
          action={<Button color="inherit" size="small" onClick={() => navigate(`/teams/${carga.teamId}`)}>{t('affiliates.viewTeam')}</Button>}
        >
          {t(carga.created ? 'affiliates.included' : 'affiliates.refreshed', { team: carga.teamName, tournament: carga.tournamentName })}{' '}
          {t('affiliates.added', { count: carga.added })}
          {carga.skipped.length > 0 && <Box>{t('affiliates.skipped', { names: carga.skipped.join(', ') })}</Box>}
          {carga.missing.length > 0 && <Box>{t('affiliates.missing', { names: carga.missing.join(', ') })}</Box>}
        </Alert>
      )}
      {!equipos && ocupado && <CircularProgress size={28} />}
      {equipos?.length === 0 && <Typography color="text.secondary">{t('affiliates.noTeams')}</Typography>}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(280px, 1fr))' } }}>
        {equipos?.map((e) => (
          <Card key={e.id} variant="outlined" role="group" aria-label={e.name} sx={{ display: 'flex', flexDirection: 'column' }}>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, flex: 1 }}>
              <Typography variant="subtitle1" component="h3" fontWeight={600}>{e.name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {[t('affiliates.players', { count: e.playerCount }), e.birthYears.length > 0 && t('affiliates.born', { years: e.birthYears.join(', ') })]
                  .filter(Boolean)
                  .join(' · ')}
              </Typography>
              {e.registrations.length > 0 && (
                <Box>
                  <Typography variant="caption" color="text.secondary">{t('affiliates.registeredIn')}</Typography>
                  {e.registrations.map((r) => (
                    <Box key={r.tournamentId} sx={{ mb: 0.5 }}>
                      <Typography variant="body2" fontWeight={600}>{r.tournamentName}</Typography>
                      <Button size="small" onClick={() => navigate(`/teams/${r.teamId}`)}>{t('affiliates.viewTeam')}</Button>
                      <Button size="small" disabled={ocupado} onClick={() => ejecutar(() => inscribir(e, { id: r.tournamentId, name: r.tournamentName }))}>
                        {t('affiliates.refresh')}
                      </Button>
                    </Box>
                  ))}
                </Box>
              )}
              <Button variant="contained" disabled={ocupado} onClick={() => setElegido(e)} sx={{ mt: 'auto', alignSelf: 'flex-start' }}>
                {t('affiliates.include')}
              </Button>
            </CardContent>
          </Card>
        ))}
      </Box>
      {elegido && (
        <IncluirDialog
          filial={filial}
          equipo={elegido}
          tournaments={tournaments.filter((x) => x.status !== 'suspended' && !elegido.registrations.some((r) => r.tournamentId === x.id))}
          onIncluir={(torneo) => inscribir(elegido, torneo)}
          onClose={() => setElegido(null)}
        />
      )}
    </Seccion>
  );
};

type IncluirProps = {
  filial: Filial;
  equipo: EquipoFilial;
  tournaments: Torneo[];
  onIncluir: (torneo: Torneo) => Promise<void>;
  onClose: () => void;
};

const IncluirDialog = ({ filial, equipo, tournaments, onIncluir, onClose }: IncluirProps) => {
  const { t } = useTranslation();
  const { fecha } = useFechas();
  const [torneoId, setTorneoId] = useState(tournaments.length === 1 ? tournaments[0].id : '');
  const [jugadores, setJugadores] = useState<JugadorFilial[] | null>(null);
  const { ocupado, error, ejecutar } = useAccion();

  useEffect(() => {
    void ejecutar(async () => setJugadores(await listAffiliatePlayers(filial.key, equipo.id)));
  }, [ejecutar, filial.key, equipo.id]);

  const torneo = tournaments.find((x) => x.id === torneoId);

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t('affiliates.includeTitle', { team: equipo.name })}</DialogTitle>
      <DialogContent sx={{ '&&': { pt: 1 } }}>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {tournaments.length === 0 ? (
          <Typography color="text.secondary">{t('affiliates.noTournaments')}</Typography>
        ) : (
          <TextField select fullWidth label={t('affiliates.tournament')} value={torneoId} onChange={(e) => setTorneoId(e.target.value)}>
            {tournaments.map((x) => <MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}
          </TextField>
        )}
        <Typography variant="subtitle2" component="h3" sx={{ mt: 2 }}>
          {t('affiliates.playersToLoad')}{jugadores && ` (${jugadores.length})`}
        </Typography>
        {!jugadores && ocupado && <CircularProgress size={24} sx={{ mt: 1 }} />}
        {jugadores?.length === 0 && <Typography variant="body2" color="text.secondary">{t('affiliates.noPlayers')}</Typography>}
        <List dense disablePadding sx={{ maxHeight: 320, overflow: 'auto' }}>
          {jugadores?.map((j) => (
            <ListItem key={j.id} disableGutters divider>
              <ListItemText primary={j.name} secondary={j.birthDate ? fecha(j.birthDate) : undefined} />
              {!j.hasIdDocument && <Typography variant="caption" color="warning.dark">{t('affiliates.noIdDocument')}</Typography>}
            </ListItem>
          ))}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('gestion.cancel')}</Button>
        <Button variant="contained" disabled={ocupado || !jugadores || !torneo} onClick={() => torneo && ejecutar(() => onIncluir(torneo))}>
          {t('affiliates.confirm')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
