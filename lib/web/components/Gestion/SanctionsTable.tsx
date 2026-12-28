import { Avatar, Box, Chip, IconButton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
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
  if (sanciones.length === 0) return <Typography color="text.secondary">{t('sanctions.empty')}</Typography>;
  const marcar = !!onEdit || sanciones.some((s) => !s.isPublic);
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
                  <Avatar variant="rounded" src={s.team?.logoUrl ?? undefined} alt="" sx={{ width: 28, height: 28 }}>
                    <GroupsIcon fontSize="small" />
                  </Avatar>
                  {s.team?.name}
                </Box>
              </TableCell>
              <TableCell sx={{ whiteSpace: 'pre-line' }}>{s.reason}</TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{monto(s.amount)}</TableCell>
              {marcar && (
                <TableCell>
                  <Chip
                    size="small"
                    variant="outlined"
                    color={s.isPublic ? 'success' : 'default'}
                    label={t(s.isPublic ? 'sanctions.public' : 'sanctions.private')}
                  />
                </TableCell>
              )}
              {onEdit && (
                <TableCell sx={{ whiteSpace: 'nowrap' }}>
                  <IconButton size="small" onClick={() => onEdit(s)} aria-label={t('sanctions.edit')}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                  <IconButton size="small" onClick={() => onDelete?.(s)} aria-label={t('sanctions.delete')}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};
