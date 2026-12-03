import React, { useState } from 'react';
import { buildValidationReport } from '../../../domain/model/importValidationReport.js';
import { editableImportFields, countryCorrectionProposal } from '../../../domain/policy/importCorrections.js';
import { Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material';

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
  DATA_ERRORS: 'Con errores de datos',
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
  if (value === 'FAILED' || value === 'ERROR' || value === 'DATA_ERRORS' || result?.totalErrors > 0) return 'error';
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

export function ImportBatches({ batches, onCompanyLink }) {
  if (!batches?.length) return null;
  return <TableContainer sx={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Desglose por empresa">
    <Table size="small" sx={{ minWidth: 540 }}>
      <TableHead><TableRow>{['Empresa', 'Estado', 'Creadas', 'Omitidas', 'Pendientes', 'Errores'].map(label => <TableCell key={label}>{label}</TableCell>)}{onCompanyLink && <TableCell>Afiliación</TableCell>}</TableRow></TableHead>
      <TableBody>{batches.map(batch => <TableRow key={batch.companyCode}>
        <TableCell component="th" scope="row">{batch.companyCode}</TableCell>
        <TableCell><Chip size="small" variant="outlined" color={importStatusColor(batch.status)} label={importStatus(batch.status)} /></TableCell>
        <TableCell>{batch.insertedRows ?? 0}</TableCell>
        <TableCell>{batch.skippedRows ?? 0}</TableCell>
        <TableCell>{batch.pendingRows ?? 0}</TableCell>
        <TableCell>{batch.errorRows ?? 0}</TableCell>
        {onCompanyLink && <TableCell>{batch.status === 'PENDING_APPROVAL' && <Button variant="outlined" onClick={() => onCompanyLink(batch.companyCode)} aria-label={`Afiliación de ${batch.companyCode}`}>Ver afiliación</Button>}</TableCell>}
      </TableRow>)}</TableBody>
    </Table>
  </TableContainer>;
}

const reviewStatuses = ['VALID', 'EXISTING', 'DUPLICATE', 'ERROR', 'EXCLUDED', 'PENDING_APPROVAL', 'PENDING_TRAINER'];
const ROWS_PER_PAGE = 20;

export function ImportReview({ preview, decisions, busy, onToggle, onCorrect }) {
  const [selectedSheet, setSheet] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [company, setCompany] = useState('');
  const [branch, setBranch] = useState('');
  const [issueCode, setIssueCode] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [editor, setEditor] = useState(null);
  const [values, setValues] = useState({});
  const [bulkField, setBulkField] = useState('');
  const [bulkValue, setBulkValue] = useState('');
  const sheets = preview.sheetSummaries ?? [];
  const sheet = sheets.some(item => item.sheetName === selectedSheet) ? selectedSheet : sheets[0]?.sheetName || '';
  const summaries = Object.entries(preview.sampleRowsBySheet ?? {});
  const excluded = new Set(decisions.filter(item => item.action === 'EXCLUDE').map(item => item.sheetName + ':' + item.rowNumber));
  const decisionFor = (name, row) => decisions.find(item => item.sheetName === name && item.rowNumber === row.rowNumber);
  const statusOf = (name, row) => excluded.has(name + ':' + row.rowNumber) ? 'EXCLUDED' : row.status;
  const allRows = summaries.flatMap(([name, rows]) => rows.map(row => ({ ...row, sheetName: name })));
  const codes = [...new Set(allRows.flatMap(row => (row.diagnostics ?? []).map(issue => issue.code)))].filter(Boolean);
  const countryProposal = countryCorrectionProposal(preview, decisions);
  const grouped = allRows.reduce((groups, row) => {
    if (statusOf(row.sheetName, row) === 'EXCLUDED') return groups;
    for (const issue of row.diagnostics ?? []) groups.set(issue.code, (groups.get(issue.code) ?? 0) + 1);
    return groups;
  }, new Map());
  const filtered = (preview.sampleRowsBySheet?.[sheet] ?? []).filter(row => (
    (!status || status === statusOf(sheet, row)) &&
    (!company || row.data?.empresa_codigo === company) &&
    (!branch || row.data?.sede_codigo === branch) &&
    (!issueCode || row.diagnostics?.some(issue => issue.code === issueCode)) &&
    (!search.trim() || [row.rowNumber, ...Object.values(row.data ?? {}), ...(row.issues ?? [])].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  ));
  const displayedPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / ROWS_PER_PAGE) - 1));
  const visibleRows=filtered.slice(displayedPage*ROWS_PER_PAGE,(displayedPage+1)*ROWS_PER_PAGE);
  function openEditor(row) {
    setValues({ ...row.data, ...decisionFor(sheet,row)?.fieldOverrides });
    setEditor({ mode:'row',sheetName:sheet,rowNumber:row.rowNumber });
  }

  const [reportError, setReportError] = useState('');
  function exportErrors() {
    try {
      setReportError('');
      saveImportFile(new Blob([buildValidationReport(preview, decisions)], { type: 'text/csv;charset=utf-8' }), 'GYMVIP_reporte_validacion.csv');
    } catch {
      setReportError('No pudimos generar el reporte completo. Vuelve a validar el archivo y reintenta.');
    }
  }
  return <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 1, mb: 2 }}>
      <Typography component="h2" variant="h6">Revisa los datos validados</Typography>
      <Button variant="outlined" disabled={!preview.totalRecords || busy} onClick={exportErrors}>Descargar reporte de validación</Button>
    </Stack>
    {reportError && <Alert severity="error" sx={{ mb: 2 }}>{reportError}</Alert>}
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
    <Typography variant="body2" color="text.secondary" sx={{ mt: 2, mb: 1.5 }}>Edita los campos permitidos o selecciona filas para proponer una corrección masiva. Cada cambio requiere volver a validar. Empresa, sede, rol e identificadores conservan el flujo del archivo original.</Typography>
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mb: 2 }}>
      {[...grouped].map(([code, count]) => <Chip key={code} label={code + ' · ' + count} variant="outlined" onClick={() => {
        const affected=allRows.find(row=>statusOf(row.sheetName,row)!=='EXCLUDED'&&row.diagnostics?.some(issue=>issue.code===code));
        if(affected)setSheet(affected.sheetName);
        setCompany('');setBranch('');setStatus('');setSearch('');setSelected(new Set());setIssueCode(code);setPage(0);
      }} />)}
    </Stack>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1, mb: 2 }}>
      <Button variant="outlined" disabled={busy || !countryProposal.length} onClick={() => setEditor({ mode: 'country' })}>Proponer Perú → PE · {countryProposal.length}</Button>
      <Button variant="outlined" disabled={busy || !selected.size || !editableImportFields(sheet).length} onClick={() => { setBulkField(editableImportFields(sheet)[0]); setBulkValue(''); setEditor({ mode: 'bulk', sheetName: sheet }); }}>Corregir selección · {selected.size}</Button>
    </Stack>
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' }, gap: 2, mb: 2 }}>
      <TextField select fullWidth size="small" label="Hoja" value={sheet} disabled={!sheets.length} onChange={event => { setSheet(event.target.value); setSelected(new Set()); setPage(0); }}>
        {sheets.map(item => <MenuItem key={item.sheetName} value={item.sheetName}>{item.sheetName} · {item.totalRows ?? 0} filas</MenuItem>)}
      </TextField>
      <TextField select fullWidth size="small" label="Estado de fila" value={status} onChange={event => { setStatus(event.target.value); setPage(0); }}>
        <MenuItem value="">Todos los estados</MenuItem>
        {reviewStatuses.map(value => <MenuItem key={value} value={value}>{importStatus(value)}</MenuItem>)}
      </TextField>
      <TextField fullWidth size="small" label="Buscar en la hoja" value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} />
      <TextField select fullWidth size="small" label="Empresa" value={company} onChange={event => { setCompany(event.target.value); setPage(0); }}>
        <MenuItem value="">Todas las empresas</MenuItem>
        {[...new Set(allRows.map(row => row.data?.empresa_codigo))].filter(Boolean).map(value => <MenuItem key={value} value={value}>{value}</MenuItem>)}
      </TextField>
      <TextField select fullWidth size="small" label="Sede" value={branch} onChange={event => { setBranch(event.target.value); setPage(0); }}>
        <MenuItem value="">Todas las sedes</MenuItem>
        {[...new Set(allRows.map(row => row.data?.sede_codigo))].filter(Boolean).map(value => <MenuItem key={value} value={value}>{value}</MenuItem>)}
      </TextField>
      <TextField select fullWidth size="small" label="Código de incidencia" value={issueCode} onChange={event => { setIssueCode(event.target.value); setPage(0); }}>
        <MenuItem value="">Todas las incidencias</MenuItem>
        {codes.map(value => <MenuItem key={value} value={value}>{value}</MenuItem>)}
      </TextField>
    </Box>
    {filtered.length ? <>
      <Stack sx={{ display:{xs:'flex',sm:'none'},gap:2 }}>
        <Button disabled={busy} onClick={()=>setSelected(new Set(filtered.map(row=>row.rowNumber)))}>Seleccionar todas las filas filtradas</Button>
        {visibleRows.map(row=><Box key={row.rowNumber} sx={{border:1,borderColor:'divider',borderRadius:2,p:2,minWidth:0}}>
          <Stack direction="row" sx={{justifyContent:'space-between',gap:1,alignItems:'center',mb:1}}>
            <Typography variant="subtitle2">Fila {row.rowNumber}</Typography>
            <Chip size="small" variant="outlined" color={importStatusColor(statusOf(sheet,row))} label={importStatus(statusOf(sheet,row))}/>
          </Stack>
          <Typography variant="body2" sx={{overflowWrap:'anywhere'}}>{Object.entries({...row.data,...decisionFor(sheet,row)?.fieldOverrides}).filter(([,value])=>value).map(([key,value])=>key+' '+value).join(' · ')}</Typography>
          {row.issues?.map((issue,index)=><Typography key={index} variant="body2" color={row.status==='ERROR'?'error.main':'text.secondary'} sx={{mt:1}}>{issue}</Typography>)}
          <Stack direction="row" sx={{flexWrap:'wrap',gap:1,mt:1}}>
            <Button disabled={busy} onClick={()=>setSelected(current=>{const next=new Set(current);if(next.has(row.rowNumber))next.delete(row.rowNumber);else next.add(row.rowNumber);return next;})} aria-pressed={selected.has(row.rowNumber)}>{selected.has(row.rowNumber)?'Deseleccionar':'Seleccionar'} fila {row.rowNumber}</Button>
            <Button disabled={busy} onClick={()=>onToggle(sheet,row.rowNumber)}>{statusOf(sheet,row)==='EXCLUDED'?'Restaurar':'Excluir'} fila {row.rowNumber}</Button>
            <Button disabled={busy||statusOf(sheet,row)==='EXISTING'} onClick={()=>openEditor(row)}>Editar fila {row.rowNumber}</Button>
          </Stack>
        </Box>)}
      </Stack>
      <TableContainer sx={{ overflowX: 'auto',display:{xs:'none',sm:'block'} }} tabIndex={0} role="region" aria-label={'Revisión de ' + sheet}>
        <Table size="small" aria-label={'Filas de ' + sheet} sx={{ minWidth: 480 }}>
          <TableHead><TableRow><TableCell><Checkbox disabled={busy || !filtered.length} checked={filtered.length > 0 && filtered.every(row => selected.has(row.rowNumber))} onChange={(_, checked) => setSelected(checked ? new Set(filtered.map(row => row.rowNumber)) : new Set())} slotProps={{ input: { 'aria-label': 'Seleccionar todas las filas filtradas' } }} /></TableCell><TableCell>Incluir</TableCell><TableCell>Fila</TableCell><TableCell>Estado</TableCell><TableCell>Datos y validación</TableCell></TableRow></TableHead>
          <TableBody>{visibleRows.map(row => {
            const rowStatus = statusOf(sheet, row);
            return <TableRow key={row.rowNumber}>
              <TableCell><Checkbox disabled={busy} checked={selected.has(row.rowNumber)} onChange={(_, checked) => setSelected(current => { const next = new Set(current); if (checked) next.add(row.rowNumber); else next.delete(row.rowNumber); return next; })} slotProps={{ input: { 'aria-label': 'Seleccionar fila ' + row.rowNumber } }} /></TableCell>
              <TableCell><Checkbox checked={rowStatus !== 'EXCLUDED'} disabled={busy} onChange={() => onToggle(sheet, row.rowNumber)} slotProps={{ input: { 'aria-label': 'Incluir fila ' + row.rowNumber + ' de ' + sheet } }} /></TableCell>
              <TableCell>{row.rowNumber}</TableCell>
              <TableCell><Chip size="small" color={importStatusColor(rowStatus)} label={importStatus(rowStatus)} variant="outlined" /></TableCell>
              <TableCell sx={{ minWidth: 180, overflowWrap: 'anywhere' }}>
                <Typography variant="body2">{Object.entries({ ...row.data, ...decisionFor(sheet, row)?.fieldOverrides }).filter(([, value]) => value).map(([key, value]) => key + ' ' + value).join(' · ')}</Typography>
                {row.issues?.map((issue, index) => <Typography key={index} variant="body2" color={rowStatus === 'ERROR' ? 'error.main' : 'text.secondary'} sx={{ mt: 0.5 }}>{issue}</Typography>)}
                <Button size="small" disabled={busy || rowStatus === 'EXISTING' || !editableImportFields(sheet).length} onClick={() => openEditor(row)}>Editar fila {row.rowNumber}</Button>
              </TableCell>
            </TableRow>;
          })}</TableBody>
        </Table>
      </TableContainer>
      <TablePagination component="div" count={filtered.length} page={displayedPage} rowsPerPage={ROWS_PER_PAGE} rowsPerPageOptions={[]} onPageChange={(_, value) => setPage(value)}
        getItemAriaLabel={type => type === 'next' ? 'Página siguiente' : 'Página anterior'} labelDisplayedRows={({ from, to, count }) => from + '–' + to + ' de ' + count}
        sx={{ '& .MuiTablePagination-toolbar': { p: 0 }, '& .MuiTablePagination-actions': { ml: 1 } }} />
    </> : <Typography color="text.secondary">No hay filas que coincidan con estos filtros.</Typography>}
    <Dialog open={Boolean(editor)} onClose={() => setEditor(null)} fullWidth maxWidth="sm" aria-labelledby="import-edit-title">
      <DialogTitle id="import-edit-title">{editor?.mode === 'row' ? 'Corregir fila ' + editor.rowNumber : 'Propuesta de corrección masiva'}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Los cambios se guardan como propuesta y se comprobarán en el servidor al volver a validar.</Typography>
        {editor?.mode === 'country' && <Alert severity="info">Convertir Perú / Peru a PE en {countryProposal.length} filas de MIEMBROS. Las filas excluidas se conservan.</Alert>}
        {editor?.mode === 'row' && <Stack sx={{ gap: 2, pt: 1 }}>{editableImportFields(editor.sheetName).map(field => <TextField key={field} label={field} value={values[field] ?? ''} onChange={event => setValues(current => ({ ...current, [field]: event.target.value }))} fullWidth multiline={field.endsWith('_json') || field === 'descripcion'} />)}</Stack>}
        {editor?.mode === 'bulk' && <Stack sx={{ gap: 2, pt: 1 }}>
          <TextField select label="Campo a corregir" value={bulkField} onChange={event => setBulkField(event.target.value)}>{editableImportFields(editor.sheetName).map(field => <MenuItem key={field} value={field}>{field}</MenuItem>)}</TextField>
          <TextField label="Nuevo valor propuesto" value={bulkValue} onChange={event => setBulkValue(event.target.value)} />
          <Alert severity="info">Se propondrá {bulkField}: {bulkValue || '(vacío)'} para {selected.size} filas seleccionadas de {editor.sheetName}.</Alert>
        </Stack>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Button onClick={() => setEditor(null)}>Cancelar</Button>
        <Button variant="contained" disabled={busy} onClick={() => {
          const changes = editor.mode === 'country' ? countryProposal : editor.mode === 'bulk'
            ? [...selected].map(rowNumber => ({ sheetName: editor.sheetName, rowNumber, fieldOverrides: { [bulkField]: bulkValue } }))
            : [{ sheetName: editor.sheetName, rowNumber: editor.rowNumber, fieldOverrides: Object.fromEntries(editableImportFields(editor.sheetName).map(field => [field, values[field] ?? ''])) }];
          onCorrect(changes); setEditor(null);
        }}>Aplicar propuesta</Button>
      </DialogActions>
    </Dialog>
  </Paper>;
}
