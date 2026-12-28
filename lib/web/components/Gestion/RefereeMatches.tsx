import { Box, Button, Chip, Paper, Typography } from '@mui/material';
import SportsIcon from '@mui/icons-material/Sports';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getRefereeMatches, type PartidoArbitraje } from '@shared/api/administracion';
import { useNavigate } from '@shared/navegacion';
import { Seccion, useFechas } from './comunes';

/** Partidos asignados a la persona de arbitraje. Desde aquí hará el informe arbitral cuando exista. */
export const RefereeMatches = () => {
  const { t } = useTranslation();
  const { fechaHora } = useFechas();
  const navigate = useNavigate();
  const [partidos, setPartidos] = useState<PartidoArbitraje[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getRefereeMatches().then(setPartidos).catch((e: Error) => setError(e.message));
  }, []);

  return (
    <Seccion icono={<SportsIcon />} titulo={t('referee.title')} ayuda={t('referee.help')} error={error}>
      {partidos?.length === 0 && <Typography color="text.secondary">{t('referee.empty')}</Typography>}
      {partidos?.map((p) => (
        <Paper key={p.id} variant="outlined" sx={{ p: 2, mb: 1.5, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <Box sx={{ flex: 1, minWidth: 220 }}>
            <Typography fontWeight={600}>
              {p.homeTeam?.name} vs {p.awayTeam?.name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('schedule.round', { round: p.round })} · {p.scheduledAt ? fechaHora(p.scheduledAt) : t('schedule.noDate')}
              {(p.tournament?.isSingleVenue ? p.tournament.venueName : p.venue?.name) &&
                ` · ${p.tournament?.isSingleVenue ? p.tournament.venueName : p.venue?.name}`}
            </Typography>
          </Box>
          {p.homeScore != null && p.awayScore != null && <Chip label={`${p.homeScore}–${p.awayScore}`} />}
          <Button size="small" onClick={() => navigate(`/tournaments/${p.tournamentId}`)}>{p.tournament?.name}</Button>
        </Paper>
      ))}
    </Seccion>
  );
};
