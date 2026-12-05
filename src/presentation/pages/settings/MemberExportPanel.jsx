import React, { useEffect, useState } from 'react';
import { Alert, Button, LinearProgress, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { allowedExportTypes, exportCell, exportColumns, exportCsv } from '../../../domain/model/memberExport.js';
import { saveImportFile } from './DataImportReview.jsx';

const labels = { members: 'Miembros', staff: 'Personal', inventory: 'Inventario', assets: 'Activos fijos', kardex: 'Kardex' };
const fileLabels = { members: 'MIEMBROS', staff: 'PERSONAL', inventory: 'INVENTARIO', assets: 'ACTIVOS', kardex: 'KARDEX' };

export default function MemberExportPanel({ token, scope, user }) {
  const [selection, setSelection] = useState('members');
  const options = allowedExportTypes(user, scope.scope);
  const dataset = options.includes(selection) ? selection : 'members';
  return <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
    <Stack sx={{ gap: 2 }}>
      <TextField select label="Datos a exportar" value={dataset} onChange={event => setSelection(event.target.value)} sx={{ maxWidth: 290 }}>
        {options.map(option => <MenuItem key={option} value={option}>{labels[option]}</MenuItem>)}
      </TextField>
      <ExportResults key={dataset} dataset={dataset} token={token} scope={scope} />
    </Stack>
  </Paper>;
}

function ExportResults({ dataset, token, scope }) {
  const { readDataExport } = useApplicationServices().dataImport;
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const { scope: kind, organizationId, branchId } = scope;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    readDataExport(dataset, token, { scope: kind, organizationId, branchId }, page, signal)
      .then(data => { if (!signal.aborted) setResult(data); })
      .catch(failure => { if (!signal.aborted) setError(failure.message); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [dataset, token, kind, organizationId, branchId, page, attempt, readDataExport]);

  function selectPage(nextPage) {
    setLoading(true);
    setError('');
    if (nextPage === page) setAttempt(value => value + 1);
    else setPage(nextPage);
  }

  function download() {
    if (loading || error || result?.page !== page || !result.items.length) return;
    const blob = new Blob(['\uFEFF', exportCsv(dataset, result.items)], { type: 'text/csv;charset=utf-8' });
    saveImportFile(blob, `GYMVIP_${fileLabels[dataset]}_${kind}_${page + 1}.csv`);
  }

  const rows = result?.page === page ? result.items : [];
  const columns = exportColumns[dataset];
  return <Stack sx={{ gap: 2, minWidth: 0 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 2 }}>
        <div>
          <Typography component="h2" variant="h6">{labels[dataset]}</Typography>
          <Typography variant="body2" color="text.secondary">Descarga la página actual del ámbito seleccionado, con hasta 100 filas por archivo.</Typography>
        </div>
        <Button variant="contained" disabled={loading || Boolean(error) || !rows.length} onClick={download}>Descargar página CSV</Button>
      </Stack>
      {loading && <LinearProgress aria-label="Preparando datos de exportación" />}
      {error && <Alert severity="error" action={<Button color="inherit" onClick={() => selectPage(page)}>Reintentar</Button>}>{error}</Alert>}
      {!loading && !error && result && <>
        {result.capped && <Alert severity="info">El ámbito supera el límite de 10 000 registros navegables. Selecciona una empresa o sede para consultar un grupo menor.</Alert>}
        {rows.length ? <>
          <TableContainer tabIndex={0} role="region" aria-label={`${labels[dataset]} del ámbito seleccionado`}>
            <Table size="small" sx={{ minWidth: 520 }}>
              <TableHead><TableRow>{columns.map(([key, label]) => <TableCell key={key}>{label}</TableCell>)}</TableRow></TableHead>
              <TableBody>{rows.map((row, index) => <TableRow key={index}>
                {columns.map(([key], columnIndex) => <TableCell key={key} component={columnIndex === 0 ? 'th' : 'td'} scope={columnIndex === 0 ? 'row' : undefined}>
                  {exportCell(row[key]) || '—'}
                </TableCell>)}
              </TableRow>)}</TableBody>
            </Table>
          </TableContainer>
          <Typography variant="body2" color="text.secondary">Página {page + 1} de {result.totalPages} · {result.totalElements} registros</Typography>
        </> : <Alert severity="info">No hay registros disponibles en esta página.</Alert>}
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
          <Button variant="outlined" onClick={() => selectPage(page - 1)} disabled={page === 0}>Anterior</Button>
          <Button variant="outlined" onClick={() => selectPage(page + 1)} disabled={!result.hasNext}>Siguiente</Button>
        </Stack>
      </>}
  </Stack>;
}
