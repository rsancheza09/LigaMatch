import { Avatar, Box, Chip, IconButton, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, useMediaQuery, type Theme } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import GroupsIcon from '@mui/icons-material/Groups';
import { useTranslation } from 'react-i18next';
import type { Sancion } from '@shared/api/administracion';
import { useFechas } from './comunes';

type Props = { sanciones: Sancion[]; onEdit?: (s: Sancion) => void; onDelete?: (s: Sancion) => void };

/** Sanciones a equipos. Las privadas solo llegan de la API a quien puede verlas, y salen marcadas. */
export const SanctionsTable = ({ sanciones, onEdit, onDelete }: Props) => {
  const { t } = useTranslation();
  const { fecha, monto } = useFechas();
  const esCelular = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'));
  if (sanciones.length === 0) return <Typography color="text.secondary">{t('sanctions.empty')}</Typography>;
  const marcar = !!onEdit || sanciones.some((s) => !s.isPublic);
  const logo = (s: Sancion) => (
    <Avatar variant="rounded" src={s.team?.logoUrl ?? undefined} alt="" sx={{ width: 28, height: 28 }}>
      <GroupsIcon fontSize="small" />
    </Avatar>
  );
  const visibilidad = (s: Sancion) => (
    <Chip
      size="small"
      variant="outlined"
      color={s.isPublic ? 'success' : 'default'}
      label={t(s.isPublic ? 'sanctions.public' : 'sanctions.private')}
    />
  );
  const acciones = (s: Sancion) => (
    <>
      <IconButton size="small" onClick={() => onEdit?.(s)} aria-label={t('sanctions.edit')}>
        <EditIcon fontSize="small" />
      </IconButton>
      <IconButton size="small" onClick={() => onDelete?.(s)} aria-label={t('sanctions.delete')}>
        <DeleteIcon fontSize="small" />
      </IconButton>
    </>
  );

  if (esCelular) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {sanciones.map((s) => (
          <Paper key={s.id} variant="outlined" data-testid="tarjeta-sancion" sx={{ p: 1.5, borderRadius: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              {logo(s)}
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{s.team?.name}</Typography>
                <Typography variant="body2" color="text.secondary">{fecha(s.sanctionDate)}</Typography>
              </Box>
              {marcar && visibilidad(s)}
            </Box>
            <Typography variant="body2" sx={{ mt: 1, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{s.reason}</Typography>
            {(s.amount != null || onEdit) && (
              <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
                <Typography variant="body2" fontWeight={600} sx={{ flex: 1 }}>
                  {s.amount != null && `${t('sanctions.amount')}: ${monto(s.amount)}`}
                </Typography>
                {onEdit && acciones(s)}
              </Box>
            )}
          </Paper>
        ))}
      </Box>
    );
  }

  return (
    <TableContainer>
      <Table size="small" sx={{ minWidth: 480 }}>
        <TableHead>
          <TableRow>
            <TableCell>{t('sanctions.date')}</TableCell>
            <TableCell>{t('sanctions.team')}</TableCell>
            <TableCell>{t('sanctions.reason')}</TableCell>
            <TableCell align="right">{t('sanctions.amount')}</TableCell>
            {marcar && <TableCell>{t('sanctions.visibility')}</TableCell>}
            {onEdit && <TableCell sx={{ width: 90 }} />}
          </TableRow>
        </TableHead>
        <TableBody>
          {sanciones.map((s) => (
            <TableRow key={s.id}>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>{fecha(s.sanctionDate)}</TableCell>
              <TableCell>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 600 }}>
                  {logo(s)}
                  {s.team?.name}
                </Box>
              </TableCell>
              <TableCell sx={{ whiteSpace: 'pre-line' }}>{s.reason}</TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{monto(s.amount)}</TableCell>
              {marcar && <TableCell>{visibilidad(s)}</TableCell>}
              {onEdit && (
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{acciones(s)}</TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};
