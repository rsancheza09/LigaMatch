import { Avatar, Box, IconButton, Paper, Typography } from '@mui/material';
import GroupsIcon from '@mui/icons-material/Groups';
import InfoIcon from '@mui/icons-material/Info';
import { useTranslation } from 'react-i18next';
import type { Match, MatchTeam } from '@shared/api/matches';
import { useFechas } from '@components/Gestion/comunes';

const Logo = ({ url }: { url?: string | null }) => (
  <Avatar variant="rounded" src={url ?? undefined} alt="" sx={{ width: 32, height: 32, borderRadius: 1 }}>
    <GroupsIcon fontSize="small" />
  </Avatar>
);

type PartidosProps = {
  matches: Match[];
  /** Sede de los torneos que se juegan en un solo lugar. */
  sedeUnica?: string | null;
  onStats: (anchor: HTMLElement, match: Match) => void;
};

/** Calendario en celular: una tarjeta por partido, agrupadas por jornada. */
export const MatchCards = ({ matches, sedeUnica, onStats }: PartidosProps) => {
  const { t } = useTranslation();
  const { fechaHora } = useFechas();
  const jornadas = [...new Set(matches.map((m) => m.round))].sort((a, b) => a - b);

  const equipo = (team: MatchTeam | undefined, goles: number | null, rival: number | null) => {
    const gano = goles != null && rival != null && goles > rival;
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Logo url={team?.logoUrl} />
        <Typography sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', fontWeight: gano ? 700 : 500 }}>{team?.name ?? '-'}</Typography>
        <Typography sx={{ fontSize: '1.25rem', fontWeight: gano ? 700 : 500, fontVariantNumeric: 'tabular-nums' }}>{goles ?? '—'}</Typography>
      </Box>
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {jornadas.map((round) => (
        <Box key={round}>
          <Typography component="h3" variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
            {t('schedule.round', { round })}
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {matches
              .filter((m) => m.round === round)
              .map((m) => (
                <Paper key={m.id} variant="outlined" data-testid="tarjeta-partido" sx={{ p: 1.5, borderRadius: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {equipo(m.homeTeam, m.homeScore, m.awayScore)}
                    {equipo(m.awayTeam, m.awayScore, m.homeScore)}
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', mt: 1, pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
                      {[m.scheduledAt ? fechaHora(m.scheduledAt) : t('schedule.noDate'), m.venue?.name ?? sedeUnica, m.group?.name]
                        .filter(Boolean)
                        .join(' · ')}
                    </Typography>
                    <IconButton size="small" onClick={(e) => onStats(e.currentTarget, m)} aria-label={t('tournament.matches.viewStats')}>
                      <InfoIcon fontSize="small" />
                    </IconButton>
                  </Box>
                </Paper>
              ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
};

export type Goleador = { playerName: string; teamName: string; teamLogoUrl?: string | null; goals: number };

/** Goleadores en celular. */
export const ScorerCards = ({ goleadores }: { goleadores: Goleador[] }) => {
  const { t } = useTranslation();
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {goleadores.map((g, i) => (
        <Paper
          key={`${g.playerName}-${g.teamName}-${i}`}
          variant="outlined"
          data-testid="tarjeta-goleador"
          sx={{ p: 1.5, borderRadius: 2, display: 'flex', alignItems: 'center', gap: 1.25 }}
        >
          <Typography sx={{ minWidth: 20, textAlign: 'center', fontWeight: 700, color: i < 3 ? 'secondary.main' : 'text.secondary' }}>{i + 1}</Typography>
          <Logo url={g.teamLogoUrl} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{g.playerName}</Typography>
            <Typography variant="body2" color="text.secondary">{g.teamName}</Typography>
          </Box>
          <Box sx={{ textAlign: 'center' }}>
            <Typography sx={{ fontSize: '1.25rem', lineHeight: 1.2, fontWeight: 700 }}>{g.goals}</Typography>
            <Typography variant="caption" color="text.secondary">{t('tournament.topScorers.goals')}</Typography>
          </Box>
        </Paper>
      ))}
    </Box>
  );
};
