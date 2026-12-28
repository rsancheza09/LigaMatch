import { Avatar, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import GroupsIcon from '@mui/icons-material/Groups';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { updateTeam, uploadTeamLogo, type Team } from '@shared/api/teams';
import { fileToBase64 } from '@shared/utils/fileUtils';
import { FileUploadButton } from '@components/FileUploadButton';
import { useAccion } from './comunes';

/** Nombre, descripción y logo del equipo. Se guardan de una vez, sin aprobación. */
export const EditTeamButton = ({ team, onSaved }: { team: Team; onSaved: () => void }) => {
  const { t } = useTranslation();
  const [abierto, setAbierto] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  /** undefined: sin cambios; null: quitar; texto: imagen nueva. */
  const [logo, setLogo] = useState<string | null | undefined>();
  const { ocupado, error, setError, ejecutar } = useAccion();

  const abrir = () => {
    setName(team.name);
    setDescription(team.description ?? '');
    setLogo(undefined);
    setError('');
    setAbierto(true);
  };
  const guardar = () =>
    ejecutar(async () => {
      if (logo) await uploadTeamLogo(team.id, logo);
      await updateTeam(team.id, { name: name.trim(), description: description.trim(), ...(logo === null && { logoUrl: null }) });
      setAbierto(false);
      onSaved();
    });
  const actual = logo === undefined ? team.logoUrl : logo;

  return (
    <>
      <Button variant="outlined" size="small" startIcon={<EditIcon />} onClick={abrir}>
        {t('gestion.editTeam')}
      </Button>
      <Dialog open={abierto} onClose={() => setAbierto(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{t('gestion.editTeam')}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, '&&': { pt: 1 } }}>
          {error && <Typography role="alert" variant="body2" color="error">{error}</Typography>}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar variant="rounded" src={actual ?? undefined} alt="" sx={{ width: 72, height: 72 }}>
              <GroupsIcon />
            </Avatar>
            <FileUploadButton
              label={t(actual ? 'gestion.changeLogo' : 'gestion.uploadLogo')}
              accept="image/png,image/jpeg,image/webp,image/gif"
              fullWidth={false}
              onChange={(f) => f && fileToBase64(f).then(setLogo)}
            />
            {actual && <Button size="small" onClick={() => setLogo(null)}>{t('gestion.removeLogo')}</Button>}
          </Box>
          <TextField label={t('team.add.name')} value={name} onChange={(e) => setName(e.target.value)} inputProps={{ maxLength: 255 }} required />
          <TextField
            label={t('team.add.description')}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            inputProps={{ maxLength: 500 }}
            multiline
            minRows={2}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAbierto(false)}>{t('gestion.cancel')}</Button>
          <Button variant="contained" onClick={guardar} disabled={ocupado || !name.trim()}>{t('gestion.save')}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
