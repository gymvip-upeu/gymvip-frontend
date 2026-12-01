import React, { useState } from 'react';
import { Box, Button, Checkbox, Chip, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material';

const statuses = {
  READY: 'Listo para confirmar',
  VALID: 'Nueva',
  EXISTING: 'Existente',
  DUPLICATE: 'Duplicada',
  ERROR: 'Con error',
  EXCLUDED: 'Excluida',
  PENDING_APPROVAL: 'Pendiente de aprobación',
  PENDING_TRAINER: 'Pendiente de entrenador',
  SUCCESS: 'Completado',
  COMPLETED: 'Completado',
  SUCCESS_WITH_PENDING: 'Procesado con pendientes',
  PARTIAL: 'Parcial',
  PROCESSING: 'En procesamiento',
  FAILED: 'Fallido',
};

export function importStatus(value, result) {
  if (['SUCCESS', 'COMPLETED'].includes(value) && result?.totalErrors > 0) return 'Procesado con errores';
  if (['SUCCESS', 'COMPLETED'].includes(value) && result?.totalStaged > 0) return 'Procesado con pendientes';
  if (value) return statuses[value] ?? 'Estado por verificar';
  if (result?.totalErrors > 0) return 'Procesado con errores';
  if (result?.totalStaged > 0) return 'Procesado con pendientes';
  return 'Procesado';
}

export function importStatusColor(value, result) {
  if (value === 'FAILED' || value === 'ERROR' || result?.totalErrors > 0) return 'error';
  if (result?.totalStaged > 0) return 'warning';
  if (value === 'SUCCESS' || value === 'COMPLETED') return 'success';
  if (!value || /PENDING|PARTIAL|DUPLICATE/.test(value)) return 'warning';
  return 'info';
}

export function saveImportFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ImportBatches({ batches }) {
  if (!batches?.length) return null;
  return <TableContainer sx={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Desglose por empresa">
    <Table size="small" sx={{ minWidth: 540 }}>
      <TableHead><TableRow>{['Empresa', 'Estado', 'Creadas', 'Omitidas', 'Pendientes', 'Errores'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead>
      <TableBody>{batches.map(batch => <TableRow key={batch.companyCode}>
        <TableCell component="th" scope="row">{batch.companyCode}</TableCell>
        <TableCell><Chip size="small" variant="outlined" color={importStatusColor(batch.status)} label={importStatus(batch.status)} /></TableCell>
        <TableCell>{batch.insertedRows ?? 0}</TableCell>
        <TableCell>{batch.skippedRows ?? 0}</TableCell>
        <TableCell>{batch.pendingRows ?? 0}</TableCell>
        <TableCell>{batch.errorRows ?? 0}</TableCell>
      </TableRow>)}</TableBody>
    </Table>
  </TableContainer>;
}

const reviewStatuses = ['VALID', 'EXISTING', 'DUPLICATE', 'ERROR', 'EXCLUDED', 'PENDING_APPROVAL', 'PENDING_TRAINER'];
const ROWS_PER_PAGE = 20;

export function ImportReview({ preview, decisions, busy, onToggle }) {
  const [selectedSheet, setSheet] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const sheets = preview.sheetSummaries ?? [];
  const sheet = sheets.some(item => item.sheetName === selectedSheet) ? selectedSheet : sheets[0]?.sheetName || '';
  const summaries = Object.entries(preview.sampleRowsBySheet ?? {});
  const excluded = new Set(decisions.map(item => item.sheetName + ':' + item.rowNumber));
  const statusOf = (name, row) => excluded.has(name + ':' + row.rowNumber) ? 'EXCLUDED' : row.status;
  const reported = summaries.flatMap(([name, rows]) => rows
    .map(row => ({ sheetName: name, number: row.rowNumber, status: statusOf(name, row) }))
    .filter(row => row.status === 'ERROR' || row.status === 'DUPLICATE' || /^PENDING/.test(row.status)));
  const filtered = (preview.sampleRowsBySheet?.[sheet] ?? []).filter(row => (
    (!status || status === statusOf(sheet, row)) &&
    (!search.trim() || [row.rowNumber, ...Object.values(row.data ?? {}), ...(row.issues ?? [])].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  ));
  const displayedPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / ROWS_PER_PAGE) - 1));

  function exportErrors() {
    const lines = reported.filter(row => Number.isSafeInteger(row.number))
      .map(row => [row.sheetName.replace(/[^A-Z0-9_]/g, ''), row.number, row.status.replace(/[^A-Z_]/g, '')].join(','));
    saveImportFile(new Blob(['Hoja,Fila,Estado\n' + lines.join('\n') + '\n'], { type: 'text/csv;charset=utf-8' }), 'GYMVIP_reporte_validacion.csv');
  }

  return <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 1, mb: 2 }}>
      <Typography component="h2" variant="h6">Revisa los datos validados</Typography>
      <Button variant="outlined" disabled={!reported.length || busy} onClick={exportErrors}>Descargar reporte de validación</Button>
    </Stack>
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mb: 2 }}>
      <Chip label={(preview.totalRecords ?? 0) + ' filas analizadas'} variant="outlined" />
      {reviewStatuses.map(value => {
        const count = summaries.reduce((total, [name, rows]) => total + rows.filter(row => statusOf(name, row) === value).length, 0);
        return count > 0 && <Chip key={value} label={importStatus(value) + ' · ' + count} color={importStatusColor(value)} variant="outlined" />;
      })}
    </Stack>
    {!!preview.dependencyIssues?.length && <Box component="ul" sx={{ pl: 2.5, my: 2 }}>
      {preview.dependencyIssues.slice(0, 12).map((issue, index) => <Typography component="li" variant="body2" color="text.secondary" key={index}>{issue}</Typography>)}
    </Box>}
    <ImportBatches batches={preview.batches} />
    <Typography variant="body2" color="text.secondary" sx={{ mt: 2, mb: 1.5 }}>Para corregir valores, edita el archivo XLSX y selecciónalo otra vez. Puedes excluir filas aquí y volver a validar.</Typography>
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' }, gap: 2, mb: 2 }}>
      <TextField select fullWidth size="small" label="Hoja" value={sheet} disabled={!sheets.length} onChange={event => { setSheet(event.target.value); setPage(0); }}>
        {sheets.map(item => <MenuItem key={item.sheetName} value={item.sheetName}>{item.sheetName} · {item.totalRows ?? 0} filas</MenuItem>)}
      </TextField>
      <TextField select fullWidth size="small" label="Estado de fila" value={status} onChange={event => { setStatus(event.target.value); setPage(0); }}>
        <MenuItem value="">Todos los estados</MenuItem>
        {reviewStatuses.map(value => <MenuItem key={value} value={value}>{importStatus(value)}</MenuItem>)}
      </TextField>
      <TextField fullWidth size="small" label="Buscar en la hoja" value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} />
    </Box>
    {filtered.length ? <>
      <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'block', sm: 'none' }, mb: 1 }}>Desliza la tabla para ver los datos y errores de cada fila.</Typography>
      <TableContainer sx={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label={'Revisión de ' + sheet}>
        <Table size="small" aria-label={'Filas de ' + sheet} sx={{ minWidth: 480 }}>
          <TableHead><TableRow><TableCell>Incluir</TableCell><TableCell>Fila</TableCell><TableCell>Estado</TableCell><TableCell>Datos y validación</TableCell></TableRow></TableHead>
          <TableBody>{filtered.slice(displayedPage * ROWS_PER_PAGE, (displayedPage + 1) * ROWS_PER_PAGE).map(row => {
            const rowStatus = statusOf(sheet, row);
            return <TableRow key={row.rowNumber}>
              <TableCell><Checkbox checked={rowStatus !== 'EXCLUDED'} disabled={busy} onChange={() => onToggle(sheet, row.rowNumber)} slotProps={{ input: { 'aria-label': 'Incluir fila ' + row.rowNumber + ' de ' + sheet } }} /></TableCell>
              <TableCell>{row.rowNumber}</TableCell>
              <TableCell><Chip size="small" color={importStatusColor(rowStatus)} label={importStatus(rowStatus)} variant="outlined" /></TableCell>
              <TableCell sx={{ minWidth: 180, overflowWrap: 'anywhere' }}>
                <Typography variant="body2">{Object.entries(row.data || {}).filter(([, value]) => value).map(([key, value]) => key + ' ' + value).join(' · ')}</Typography>
                {row.issues?.map((issue, index) => <Typography key={index} variant="body2" color={rowStatus === 'ERROR' ? 'error.main' : 'text.secondary'} sx={{ mt: 0.5 }}>{issue}</Typography>)}
              </TableCell>
            </TableRow>;
          })}</TableBody>
        </Table>
      </TableContainer>
      <TablePagination component="div" count={filtered.length} page={displayedPage} rowsPerPage={ROWS_PER_PAGE} rowsPerPageOptions={[]} onPageChange={(_, value) => setPage(value)}
        getItemAriaLabel={type => type === 'next' ? 'Página siguiente' : 'Página anterior'} labelDisplayedRows={({ from, to, count }) => from + '–' + to + ' de ' + count}
        sx={{ '& .MuiTablePagination-toolbar': { p: 0 }, '& .MuiTablePagination-actions': { ml: 1 } }} />
    </> : <Typography color="text.secondary">No hay filas que coincidan con estos filtros.</Typography>}
  </Paper>;
}
