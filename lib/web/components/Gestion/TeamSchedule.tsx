import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getTeamSchedule, scheduleMatch, type PartidoEquipo } from '@shared/api/administracion';
import type { TeamVenue } from '@shared/api/teams';
import { toLocalDateTimeString } from '@shared/utils/dateUtils';
import { Seccion, useAccion, useFechas } from './comunes';

type Props = { teamId: string; venues: TeamVenue[]; /** El administrador cambia la fecha sin pedir aprobación. */ esAdmin: boolean };

/** Partidos del equipo: el encargado programa los de local y pide cambios en los que ya tienen fecha. */
export const TeamSchedule = ({ teamId, venues, esAdmin }: Props) => {
  const { t } = useTranslation();
  const { fechaHora } = useFechas();
  const [partidos, setPartidos] = useState<PartidoEquipo[]>([]);
  const [abierto, setAbierto] = useState<PartidoEquipo | null>(null);
  const [form, setForm] = useState({ fecha: '', venueId: '', motivo: '' });
  const [aviso, setAviso] = useState('');
  const { ocupado, error, setError, ejecutar } = useAccion();

  const cargar = useCallback(async () => setPartidos(await getTeamSchedule(teamId)), [teamId]);
  useEffect(() => {
    cargar().catch((e: Error) => setError(e.message));
  }, [cargar, setError]);

  const abrir = (p: PartidoEquipo) => {
    setError('');
    setAviso('');
    setForm({
      fecha: toLocalDateTimeString(p.pendingRequest?.scheduledAt ?? p.scheduledAt),
      venueId: p.venueId ?? venues.find((v) => v.isOfficial)?.id ?? '',
      motivo: p.pendingRequest?.reason ?? '',
    });
    setAbierto(p);
  };
  const guardar = () =>
    ejecutar(async () => {
      if (!abierto) return;
      const { status } = await scheduleMatch(abierto.id, {
        scheduledAt: new Date(form.fecha).toISOString(),
        ...(!abierto.tournament?.isSingleVenue && { venueId: form.venueId || null }),
        reason: form.motivo.trim() || undefined,
      });
      setAviso(t(status === 'pending' ? 'schedule.requestSent' : 'schedule.saved'));
      setAbierto(null);
      await cargar();
    });

  const esCambio = !!abierto?.scheduledAt && !esAdmin;

  return (
    <Seccion
      icono={<CalendarMonthIcon />}
      titulo={t('schedule.teamTitle')}
      ayuda={t('schedule.teamHelp')}
      error={abierto ? '' : error}
    >
      {aviso && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setAviso('')}>{aviso}</Alert>}
      {partidos.length === 0 && <Typography color="text.secondary">{t('schedule.noMatches')}</Typography>}
      {partidos.map((p) => {
        const vencida = !!p.deadlineAt && new Date(p.deadlineAt) < new Date();
        const programable = p.homeTeamId === teamId && p.status === 'scheduled';
        const cerrado = programable && !p.scheduledAt && vencida && !esAdmin;
        return (
          <Box
            key={p.id}
            sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', py: 1.5, borderBottom: '1px solid', borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}
          >
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography fontWeight={600}>
                {p.homeTeam?.name} {p.homeScore != null && p.awayScore != null ? `${p.homeScore}–${p.awayScore}` : 'vs'} {p.awayTeam?.name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t('schedule.round', { round: p.round })} · {p.scheduledAt ? fechaHora(p.scheduledAt) : t('schedule.noDate')}
                {(p.tournament?.isSingleVenue ? p.tournament.venueName : p.venue?.name) &&
                  ` · ${p.tournament?.isSingleVenue ? p.tournament.venueName : p.venue?.name}`}
              </Typography>
              {programable && !p.scheduledAt && p.deadlineAt && (
                <Typography variant="body2" color={vencida ? 'error' : 'warning.dark'}>
                  {t(vencida ? 'schedule.deadlinePassed' : 'schedule.deadlineUntil', { date: fechaHora(p.deadlineAt) })}
                </Typography>
              )}
              {p.pendingRequest && (
                <Chip
                  size="small"
                  color="warning"
                  variant="outlined"
                  sx={{ mt: 0.5 }}
                  label={t('schedule.pendingChange', { date: fechaHora(p.pendingRequest.scheduledAt) })}
                />
              )}
            </Box>
            {programable && !cerrado && (
              <Button size="small" variant={p.scheduledAt ? 'outlined' : 'contained'} onClick={() => abrir(p)}>
                {t(!p.scheduledAt ? 'schedule.schedule' : esAdmin ? 'schedule.change' : 'schedule.requestChange')}
              </Button>
            )}
          </Box>
        );
      })}

      <Dialog open={!!abierto} onClose={() => setAbierto(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{t(esCambio ? 'schedule.requestChange' : 'schedule.schedule')}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, '&&': { pt: 1 } }}>
          <Typography variant="body2" color="text.secondary">
            {abierto?.homeTeam?.name} vs {abierto?.awayTeam?.name}
          </Typography>
          {esCambio && <Alert severity="info">{t('schedule.needsApproval')}</Alert>}
          {error && <Typography role="alert" variant="body2" color="error">{error}</Typography>}
          <TextField
            label={t('schedule.dateTime')}
            type="datetime-local"
            value={form.fecha}
            onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))}
            inputProps={{ min: toLocalDateTimeString(new Date()) }}
            InputLabelProps={{ shrink: true }}
            required
          />
          {!abierto?.tournament?.isSingleVenue && venues.length > 0 && (
            <TextField select label={t('schedule.venue')} value={form.venueId} onChange={(e) => setForm((f) => ({ ...f, venueId: e.target.value }))}>
              <MenuItem value="">{t('schedule.noVenue')}</MenuItem>
              {venues.map((v) => (
                <MenuItem key={v.id} value={v.id}>{v.name}</MenuItem>
              ))}
            </TextField>
          )}
          {esCambio && (
            <TextField
              label={t('schedule.reason')}
              value={form.motivo}
              onChange={(e) => setForm((f) => ({ ...f, motivo: e.target.value }))}
              inputProps={{ maxLength: 500 }}
              multiline
              minRows={2}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAbierto(null)}>{t('gestion.cancel')}</Button>
          <Button variant="contained" onClick={guardar} disabled={ocupado || !form.fecha}>
            {t(esCambio ? 'schedule.sendRequest' : 'gestion.save')}
          </Button>
        </DialogActions>
      </Dialog>
    </Seccion>
  );
};
