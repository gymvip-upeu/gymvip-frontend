import React, { useEffect, useState } from 'react';
import { Alert, Button, LinearProgress, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { memberExportCsv } from '../../../domain/model/memberExport.js';
import { saveImportFile } from './DataImportReview.jsx';

export default function MemberExportPanel({ token, scope }) {
  const { readMemberExport } = useApplicationServices().dataImport;
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const { scope: kind, organizationId, branchId } = scope;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    readMemberExport(token, { scope: kind, organizationId, branchId }, page, signal)
      .then(data => { if (!signal.aborted) setResult(data); })
      .catch(failure => { if (!signal.aborted) setError(failure.message); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token, kind, organizationId, branchId, page, attempt, readMemberExport]);

  function selectPage(nextPage) {
    setLoading(true);
    setError('');
    if (nextPage === page) setAttempt(value => value + 1);
    else setPage(nextPage);
  }

  function download() {
    if (loading || error || result?.page !== page || !result.items.length) return;
    const blob = new Blob(['\uFEFF', memberExportCsv(result.items)], { type: 'text/csv;charset=utf-8' });
    saveImportFile(blob, `GYMVIP_MIEMBROS_${kind}_${page + 1}.csv`);
  }

  const rows = result?.page === page ? result.items : [];
  return <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
    <Stack sx={{ gap: 2 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 2 }}>
        <div>
          <Typography component="h2" variant="h6">Exportar miembros</Typography>
          <Typography variant="body2" color="text.secondary">Descarga la página actual del ámbito seleccionado, con hasta 100 miembros por archivo.</Typography>
        </div>
        <Button variant="contained" disabled={loading || Boolean(error) || !rows.length} onClick={download}>Descargar página CSV</Button>
      </Stack>
      {loading && <LinearProgress aria-label="Preparando datos de exportación" />}
      {error && <Alert severity="error" action={<Button color="inherit" onClick={() => selectPage(page)}>Reintentar</Button>}>{error}</Alert>}
      {!loading && !error && result && <>
        {result.capped && <Alert severity="info">El ámbito supera el límite de 10 000 registros navegables. Selecciona una empresa o sede para consultar un grupo menor.</Alert>}
        {rows.length ? <>
          <TableContainer tabIndex={0} role="region" aria-label="Miembros del ámbito seleccionado">
            <Table size="small" sx={{ minWidth: 520 }}>
              <TableHead><TableRow>{['Código', 'Miembro', 'Estado', 'Empresa', 'Sede'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead>
              <TableBody>{rows.map(row => <TableRow key={JSON.stringify([row.organizationCode, row.memberCode])}>
                <TableCell component="th" scope="row">{row.memberCode}</TableCell>
                <TableCell>{[row.firstName, row.lastName].filter(Boolean).join(' ')}</TableCell>
                <TableCell>{row.status}</TableCell>
                <TableCell>{row.organizationName}</TableCell>
                <TableCell>{row.branchName || 'Sin sede'}</TableCell>
              </TableRow>)}</TableBody>
            </Table>
          </TableContainer>
          <Typography variant="body2" color="text.secondary">Página {page + 1} de {result.totalPages} · {result.totalElements} miembros</Typography>
        </> : <Alert severity="info">No hay miembros disponibles en esta página.</Alert>}
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
          <Button variant="outlined" onClick={() => selectPage(page - 1)} disabled={page === 0}>Anterior</Button>
          <Button variant="outlined" onClick={() => selectPage(page + 1)} disabled={!result.hasNext}>Siguiente</Button>
        </Stack>
      </>}
    </Stack>
  </Paper>;
}
