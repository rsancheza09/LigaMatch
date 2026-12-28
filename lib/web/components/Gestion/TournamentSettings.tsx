import { Avatar, Box, Button, Card, CardContent, Switch, Typography } from '@mui/material';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import PeopleIcon from '@mui/icons-material/People';
import PublicIcon from '@mui/icons-material/Public';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { addTournamentStaff, removeTournamentStaff, type PersonasTorneo, type TipoPersona } from '@shared/api/administracion';
import { updateTournament, uploadTournamentLogo, type Tournament } from '@shared/api/tournaments';
import type { RootState } from '@shared/store';
import { fileToBase64 } from '@shared/utils/fileUtils';
import { FileUploadButton } from '@components/FileUploadButton';
import { Seccion, useAccion } from './comunes';
import { PeopleList } from './PeopleList';

type AjustesProps = { tournament: Tournament; onChange: (cambios: Partial<Tournament>) => void };

/** Logo del torneo y si es público o privado. */
export const LogoAndVisibility = ({ tournament, onChange }: AjustesProps) => {
  const { t } = useTranslation();
  const { ocupado, error, ejecutar } = useAccion();

  const cambiarLogo = (file: File | null) =>
    file &&
    ejecutar(async () => {
      const { url } = await uploadTournamentLogo(tournament.id, await fileToBase64(file), file.name, file.type);
      await updateTournament(tournament.id, { logoUrl: url });
      onChange({ logoUrl: url });
    });

  return (
    <Card variant="outlined" sx={{ mb: 2 }}>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <PublicIcon color={tournament.isPublic ? 'primary' : 'disabled'} />
          <Box sx={{ flex: 1 }}>
            <Typography>{t(tournament.isPublic ? 'gestion.tournamentPublic' : 'gestion.tournamentPrivate')}</Typography>
            <Typography variant="body2" color="text.secondary">
              {t(tournament.isPublic ? 'gestion.tournamentPublicHelp' : 'gestion.tournamentPrivateHelp')}
            </Typography>
          </Box>
          <Switch
            checked={!!tournament.isPublic}
            disabled={ocupado}
            inputProps={{ 'aria-label': t('gestion.tournamentPublic') }}
            onChange={(e) => {
              const isPublic = e.target.checked;
              ejecutar(async () => {
                await updateTournament(tournament.id, { isPublic });
                onChange({ isPublic });
              });
            }}
          />
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar variant="rounded" src={tournament.logoUrl} alt="" sx={{ width: 40, height: 40 }}>
            <EmojiEventsIcon />
          </Avatar>
          <Typography sx={{ flex: 1 }}>{t('gestion.logo')}</Typography>
          {tournament.logoUrl && (
            <Button
              size="small"
              disabled={ocupado}
              onClick={() =>
                ejecutar(async () => {
                  await updateTournament(tournament.id, { logoUrl: null });
                  onChange({ logoUrl: undefined });
                })
              }
            >
              {t('gestion.removeLogo')}
            </Button>
          )}
          <FileUploadButton
            label={t(tournament.logoUrl ? 'gestion.changeLogo' : 'gestion.uploadLogo')}
            accept="image/png,image/jpeg,image/webp,image/gif"
            fullWidth={false}
            onChange={cambiarLogo}
          />
        </Box>
        {error && <Typography role="alert" variant="body2" color="error">{error}</Typography>}
      </CardContent>
    </Card>
  );
};

type PersonasProps = { tournamentId: string; personas: PersonasTorneo; onChange: (p: PersonasTorneo) => void };

/** Administradores (los pone el super admin) y arbitraje del torneo. */
export const TournamentPeople = ({ tournamentId, personas, onChange }: PersonasProps) => {
  const { t } = useTranslation();
  const superAdmin = useSelector((s: RootState) => !!s.auth.user?.isSuperAdmin);
  const acciones = (tipo: TipoPersona) => ({
    onAdd: async (email: string) => onChange(await addTournamentStaff(tournamentId, tipo, email)),
    onRemove: async (userId: string) => onChange(await removeTournamentStaff(tournamentId, tipo, userId)),
  });
  return (
    <Seccion icono={<PeopleIcon />} titulo={t('staff.title')} ayuda={t('staff.help')}>
      <PeopleList
        titulo={t('staff.admins')}
        vacio={t('staff.noAdmins')}
        personas={personas.admins}
        {...(superAdmin && acciones('admins'))}
      />
      <PeopleList titulo={t('staff.referees')} vacio={t('staff.noReferees')} personas={personas.referees} {...acciones('referees')} />
    </Seccion>
  );
};
