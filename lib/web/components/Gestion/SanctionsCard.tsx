import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import GavelIcon from '@mui/icons-material/Gavel';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createSanction, deleteSanction, listSanctions, updateSanction, type Sancion } from '@shared/api/administracion';
import { getTodayLocalDateString } from '@shared/utils/dateUtils';
import { Seccion, useAccion } from './comunes';
import { SanctionsTable } from './SanctionsTable';

type Props = { tournamentId: string; teams: Array<{ id: string; name: string }> };
type Formulario = { id?: string; teamId: string; reason: string; amount: string; sanctionDate: string; isPublic: boolean };

/** Sanciones a equipos para el administrador, que elige si cada una es pública o privada. */
export const SanctionsCard = ({ tournamentId, teams }: Props) => {
  const { t } = useTranslation();
  const [sanciones, setSanciones] = useState<Sancion[]>([]);
  const [form, setForm] = useState<Formulario | null>(null);
  const [borrar, setBorrar] = useState<Sancion | null>(null);
  const { ocupado, error, setError, ejecutar } = useAccion();

  useEffect(() => {
    listSanctions(tournamentId).then(setSanciones).catch((e: Error) => setError(e.message));
  }, [tournamentId, setError]);

  const abrir = (f: Formulario) => {
    setError('');
    setForm(f);
  };
  const cambiar = (c: Partial<Formulario>) => setForm((f) => f && { ...f, ...c });

  const guardar = () =>
    ejecutar(async () => {
      if (!form) return;
      const datos = {
        reason: form.reason.trim(),
        amount: form.amount === '' ? null : Number(form.amount),
        sanctionDate: form.sanctionDate,
        isPublic: form.isPublic,
      };
      if (form.id) await updateSanction(tournamentId, form.id, datos);
      else await createSanction(tournamentId, { ...datos, teamId: form.teamId });
      setForm(null);
      setSanciones(await listSanctions(tournamentId));
    });

  return (
    <Seccion
      icono={<GavelIcon />}
      titulo={t('sanctions.title')}
      ayuda={t('sanctions.help')}
      error={form || borrar ? '' : error}
      accion={
        <Button
          variant="contained"
          size="small"
          startIcon={<AddIcon />}
          disabled={teams.length === 0}
          onClick={() => abrir({ teamId: '', reason: '', amount: '', sanctionDate: getTodayLocalDateString(), isPublic: false })}
        >
          {t('sanctions.add')}
        </Button>
      }
    >
      <SanctionsTable
        sanciones={sanciones}
        onEdit={(s) => abrir({ ...s, amount: s.amount == null ? '' : String(Number(s.amount)) })}
        onDelete={(s) => {
          setError('');
          setBorrar(s);
        }}
      />

      <Dialog open={!!form} onClose={() => setForm(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{t(form?.id ? 'sanctions.edit' : 'sanctions.add')}</DialogTitle>
        {form && (
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, '&&': { pt: 1 } }}>
            {error && <Typography role="alert" variant="body2" color="error">{error}</Typography>}
            <TextField
              select
              label={t('sanctions.team')}
              value={form.teamId}
              onChange={(e) => cambiar({ teamId: e.target.value })}
              disabled={!!form.id}
              required
            >
              {teams.map((e) => (
                <MenuItem key={e.id} value={e.id}>{e.name}</MenuItem>
              ))}
            </TextField>
            <TextField
              label={t('sanctions.reason')}
              value={form.reason}
              onChange={(e) => cambiar({ reason: e.target.value })}
              inputProps={{ maxLength: 1000 }}
              multiline
              minRows={2}
              required
            />
            <TextField
              label={t('sanctions.amountOptional')}
              type="number"
              inputProps={{ min: 0 }}
              value={form.amount}
              onChange={(e) => cambiar({ amount: e.target.value })}
            />
            <TextField
              label={t('sanctions.date')}
              type="date"
              value={form.sanctionDate}
              onChange={(e) => cambiar({ sanctionDate: e.target.value })}
              InputLabelProps={{ shrink: true }}
              required
            />
            <RadioGroup value={String(form.isPublic)} onChange={(e) => cambiar({ isPublic: e.target.value === 'true' })}>
              <FormControlLabel value="false" control={<Radio />} label={t('sanctions.privateHelp')} />
              <FormControlLabel value="true" control={<Radio />} label={t('sanctions.publicHelp')} />
            </RadioGroup>
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setForm(null)}>{t('gestion.cancel')}</Button>
          <Button variant="contained" onClick={guardar} disabled={ocupado || !form?.teamId || !form.reason.trim() || !form.sanctionDate}>
            {t('gestion.save')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!borrar} onClose={() => setBorrar(null)}>
        <DialogTitle>{t('sanctions.delete')}</DialogTitle>
        <DialogContent>
          <Typography>{t('sanctions.deleteConfirm', { team: borrar?.team?.name })}</Typography>
          {error && <Typography role="alert" variant="body2" color="error">{error}</Typography>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBorrar(null)}>{t('gestion.cancel')}</Button>
          <Button
            color="error"
            variant="contained"
            disabled={ocupado}
            onClick={() =>
              ejecutar(async () => {
                if (!borrar) return;
                await deleteSanction(tournamentId, borrar.id);
                setSanciones((prev) => prev.filter((s) => s.id !== borrar.id));
                setBorrar(null);
              })
            }
          >
            {t('sanctions.delete')}
          </Button>
        </DialogActions>
      </Dialog>
    </Seccion>
  );
};
