import { Box, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  decideScheduleRequest,
  listDeadlines,
  listScheduleRequests,
  saveDeadline,
  type LimiteJornada,
  type SolicitudProgramacion,
} from '@shared/api/administracion';
import type { Match } from '@shared/api/matches';
import { toLocalDateTimeString } from '@shared/utils/dateUtils';
import { Seccion, useAccion, useFechas } from './comunes';

type Props = { tournamentId: string; matches: Match[]; onMatchesChanged: () => void };

/** Fecha límite de cada jornada para que los encargados programen, y los cambios que piden. */
export const ScheduleRulesCard = ({ tournamentId, matches, onMatchesChanged }: Props) => {
  const { t } = useTranslation();
  const { fechaHora } = useFechas();
  const [limites, setLimites] = useState<LimiteJornada[]>([]);
  const [borradores, setBorradores] = useState<Record<number, string>>({});
  const [solicitudes, setSolicitudes] = useState<SolicitudProgramacion[]>([]);
  const { ocupado, error, setError, ejecutar } = useAccion();

  const cargar = useCallback(async () => {
    const [l, s] = await Promise.all([listDeadlines(tournamentId), listScheduleRequests(tournamentId)]);
    setLimites(l);
    setSolicitudes(s);
  }, [tournamentId]);
  useEffect(() => {
    cargar().catch((e: Error) => setError(e.message));
  }, [cargar, setError]);

  const jornadas = useMemo(() => {
    const mapa = new Map<number, { total: number; sinFecha: number }>();
    for (const m of matches) {
      const j = mapa.get(m.round) ?? { total: 0, sinFecha: 0 };
      j.total += 1;
      if (!m.scheduledAt && m.status === 'scheduled') j.sinFecha += 1;
      mapa.set(m.round, j);
    }
    return [...mapa].sort(([a], [b]) => a - b);
  }, [matches]);

  const guardado = (round: number) => toLocalDateTimeString(limites.find((l) => l.round === round)?.deadlineAt);
  const guardar = (round: number) =>
    ejecutar(async () => {
      const valor = borradores[round];
      setLimites(await saveDeadline(tournamentId, round, valor ? new Date(valor).toISOString() : null));
      setBorradores(({ [round]: _, ...resto }) => resto);
    });
  const decidir = (id: string, decision: 'approve' | 'reject') =>
    ejecutar(async () => {
      await decideScheduleRequest(id, decision);
      await cargar();
      onMatchesChanged();
    });

  return (
    <Seccion icono={<EventAvailableIcon />} titulo={t('schedule.adminTitle')} ayuda={t('schedule.adminHelp')} error={error}>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>{t('schedule.requests')}</Typography>
      {solicitudes.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>{t('schedule.noRequests')}</Typography>
      ) : (
        <Box sx={{ mb: 3 }}>
          {solicitudes.map((s) => (
            <Box
              key={s.id}
              sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}
            >
              <Box sx={{ flex: 1, minWidth: 240 }}>
                <Typography fontWeight={600}>
                  {s.match?.homeTeam?.name} vs {s.match?.awayTeam?.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t('schedule.round', { round: s.match?.round })} · {fechaHora(s.match?.scheduledAt)} → <strong>{fechaHora(s.scheduledAt)}</strong>
                  {s.venue && s.venue.id !== s.match?.venue?.id && ` · ${s.venue.name}`}
                </Typography>
                {s.reason && <Typography variant="body2">{t('schedule.reasonLabel', { reason: s.reason })}</Typography>}
              </Box>
              <Button size="small" variant="contained" disabled={ocupado} onClick={() => decidir(s.id, 'approve')}>
                {t('playerChangeRequests.approve')}
              </Button>
              <Button size="small" variant="outlined" color="error" disabled={ocupado} onClick={() => decidir(s.id, 'reject')}>
                {t('playerChangeRequests.reject')}
              </Button>
            </Box>
          ))}
        </Box>
      )}

      <Typography variant="subtitle2" sx={{ mb: 1 }}>{t('schedule.deadlines')}</Typography>
      {jornadas.length === 0 ? (
        <Typography variant="body2" color="text.secondary">{t('schedule.noRounds')}</Typography>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{t('schedule.roundColumn')}</TableCell>
                <TableCell>{t('schedule.unscheduled')}</TableCell>
                <TableCell>{t('schedule.deadline')}</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {jornadas.map(([round, { total, sinFecha }]) => (
                <TableRow key={round}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{t('schedule.round', { round })}</TableCell>
                  <TableCell>{t('schedule.ofTotal', { count: sinFecha, total })}</TableCell>
                  <TableCell>
                    <TextField
                      size="small"
                      type="datetime-local"
                      inputProps={{ 'aria-label': t('schedule.deadlineOf', { round }) }}
                      value={borradores[round] ?? guardado(round)}
                      onChange={(e) => setBorradores((b) => ({ ...b, [round]: e.target.value }))}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      size="small"
                      disabled={ocupado || borradores[round] === undefined || borradores[round] === guardado(round)}
                      onClick={() => guardar(round)}
                    >
                      {t('gestion.save')}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Seccion>
  );
};
