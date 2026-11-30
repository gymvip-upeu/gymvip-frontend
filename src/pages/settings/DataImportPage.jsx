import React, { useState } from 'react';
import { Alert, Box, Button, Checkbox, Chip, Divider, LinearProgress, MenuItem, Stack, Step, StepLabel, Stepper, Tab, Tabs, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext';
import { downloadDataImportTemplate, previewDataImportApi, confirmDataImportApi, getDataImportHistoryApi } from '../../api/dataImportApi';

export default function DataImportPage({ scope = {} }) {
  return <ImportWorkspace key={`${scope.organizationId || 'own'}:${scope.branchId || 'all'}`} scope={scope} />;
}
function ImportWorkspace({ scope }) {
  const { token, user } = useAuth();
  const [tab, setTab] = useState(0);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [sheet, setSheet] = useState('');
  const [decisions, setDecisions] = useState([]);
  const [needsValidation, setNeedsValidation] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const roles = (user?.roles || []).map(role => String(role).replace(/^ROLE_/, ''));
  const platform = roles.includes('SUPER_ADMIN');
  const branchOnly = roles.includes('GERENTE_SEDE') && !roles.some(role => ['SUPER_ADMIN', 'ADMIN_EMPRESA', 'ADMIN', 'GERENTE_GENERAL'].includes(role));
  const included = preview?.validRecords || 0;
  const rows = preview?.sampleRowsBySheet?.[sheet] || [];
  const changed = () => { setNeedsValidation(true); setConfirmed(false); setResult(null); };
  const exclusion = (name, row) => decisions.some(item => item.sheetName === name && item.rowNumber === row);
  const toggle = (name, row) => { setDecisions(current => exclusion(name, row) ? current.filter(item => item.sheetName !== name || item.rowNumber !== row) : [...current, { sheetName: name, rowNumber: row, action: 'EXCLUDE' }]); changed(); };

  async function download(type) {
    setBusy(true); setError('');
    try {
      const blob = await downloadDataImportTemplate(type, token, scope); const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url; link.download = `GYMVIP_${type}.xlsx`; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function analyze() {
    if (!file || busy) return;
    setBusy(true); setError(''); setConfirmed(false); setResult(null);
    try { const response = await previewDataImportApi(file, token, scope, decisions); setPreview(response); setSheet(current => response.sheetSummaries?.some(item => item.sheetName === current) ? current : response.sheetSummaries?.[0]?.sheetName || ''); setNeedsValidation(false); }
    catch (err) { setError(err.message); setPreview(null); } finally { setBusy(false); }
  }
  async function apply() {
    if (!preview?.readyForImport || needsValidation || !confirmed || busy) return;
    setBusy(true); setError('');
    try { setResult(await confirmDataImportApi(file, 'CREATE_ONLY', decisions, token, scope, preview.previewHash, true)); setConfirmed(false); }
    catch (err) { setError(err.message); setNeedsValidation(true); setConfirmed(false); } finally { setBusy(false); }
  }
  async function loadHistory() {
    setTab(1); setBusy(true); setError('');
    try { setHistory(await getDataImportHistoryApi(token, scope) || []); } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return <Box sx={{ maxWidth: 1280, mx: 'auto', py: 2 }}>
    <Typography component="h1" variant="h4" fontWeight={750}>Importación de datos</Typography>
    <Typography color="text.secondary" mt={1} mb={3} maxWidth="72ch">Prepara una plantilla, revisa los datos y confirma su creación. El archivo se valida de nuevo antes de aplicar el lote completo.</Typography>
    <Alert severity="info" sx={{ mb: 3 }}>{branchOnly ? 'Importarás únicamente personal, miembros y clases de tu sede asignada. Los datos de empresa no se modifican.' : scope.organizationId ? 'El archivo se limitará a la empresa seleccionada y, si corresponde, a la sede seleccionada.' : platform ? 'Puedes trabajar con varias empresas aprobadas usando sus códigos. Las empresas nuevas quedan pendientes de afiliación y aprobación.' : 'El archivo se limitará a tu empresa y a las sedes autorizadas.'}</Alert>
    <Tabs value={tab} onChange={(_, value) => value === 1 ? loadHistory() : setTab(0)} sx={{ mb: 3 }} aria-label="Importación e historial"><Tab label="Importar archivo" /><Tab label="Historial" /></Tabs>
    {busy && <LinearProgress aria-label="Procesando importación" sx={{ mb: 2 }} />}
    {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
    {tab === 0 && <Stack spacing={3}>
      <Stepper activeStep={result ? 3 : preview ? 1 : 0} alternativeLabel sx={{ display: { xs: 'none', sm: 'flex' } }}>{['Preparar archivo', 'Revisar y validar', 'Confirmar lote', 'Resultado'].map(label => <Step key={label}><StepLabel>{label}</StepLabel></Step>)}</Stepper>
      <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, p: { xs: 2, sm: 3 } }}>
        <Typography variant="h6" mb={1}>Prepara tu archivo</Typography>
        <Typography variant="body2" color="text.secondary" mb={2}>La plantilla incluye instrucciones y códigos de empresas y sedes de tu ámbito. Las filas existentes se omiten; no se sobrescriben datos.</Typography>
        <Stack direction="row" gap={1.5} flexWrap="wrap" mb={3}><Button variant="outlined" disabled={busy} onClick={() => download('empty')}>Descargar plantilla vacía</Button><Button disabled={busy} onClick={() => download('example')}>Ver ejemplo completo</Button><Button disabled={busy} onClick={() => download('demo')}>Descargar datos de ejemplo</Button></Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems={{ sm: 'center' }}>
          <Button component="label" variant="outlined" disabled={busy}>Seleccionar archivo XLSX<input hidden type="file" accept=".xlsx" disabled={busy} onChange={event => { const next = event.target.files?.[0]; event.target.value = ''; if (!next) return; setFile(next); setPreview(null); setDecisions([]); setResult(null); setConfirmed(false); setError(''); }} /></Button>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>{file ? `${file.name} · ${(file.size / 1024).toFixed(0)} KB` : 'Hasta 5 MB y 2000 filas. Sin fórmulas ni macros.'}</Typography>
          <Button variant="contained" disabled={!file || busy || Boolean(result)} onClick={analyze}>{needsValidation ? 'Volver a validar' : 'Validar archivo'}</Button>
        </Stack>
      </Box>
      {preview && !result && <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, p: { xs: 2, sm: 3 }, minWidth: 0 }}>
        <Typography variant="h6" mb={2}>Revisa las filas antes de importar</Typography>
        <Stack direction="row" gap={1} flexWrap="wrap" mb={2}><Chip label={`${preview.totalRecords} filas analizadas`} variant="outlined" /><Chip label={`${included} válidas o existentes`} color="success" variant="outlined" /><Chip label={`${preview.invalidRecords} con errores`} color={preview.invalidRecords ? 'error' : 'default'} variant="outlined" />{preview.stagedRecords > 0 && <Chip label={`${preview.stagedRecords} empresas pendientes`} color="warning" variant="outlined" />}</Stack>
        {preview.dependencyIssues?.map((issue, index) => <Alert key={index} severity="error" sx={{ mb: 1 }}>{issue}</Alert>)}
        {needsValidation && <Alert severity="warning" sx={{ mb: 2 }}>Cambiaste las exclusiones. Vuelve a validar para comprobar las dependencias antes de confirmar.</Alert>}
        <TextField select fullWidth size="small" label="Hoja" value={sheet} onChange={event => setSheet(event.target.value)} sx={{ mb: 2 }}>{preview.sheetSummaries?.map(summary => <MenuItem key={summary.sheetName} value={summary.sheetName}>{summary.sheetName} · {summary.totalRows} filas · {summary.invalidRows} errores</MenuItem>)}</TextField>
        <TableContainer sx={{ maxHeight: 480 }}><Table stickyHeader size="small" aria-label={`Filas de ${sheet}`}><TableHead><TableRow><TableCell>Incluir</TableCell><TableCell>Fila</TableCell><TableCell>Estado</TableCell><TableCell>Datos y validación</TableCell></TableRow></TableHead><TableBody>
          {rows.map(row => <TableRow key={row.rowNumber}><TableCell><Checkbox checked={!exclusion(sheet, row.rowNumber)} disabled={busy} onChange={() => toggle(sheet, row.rowNumber)} inputProps={{ 'aria-label': `Incluir fila ${row.rowNumber} de ${sheet}` }} /></TableCell><TableCell>{row.rowNumber}</TableCell><TableCell><Chip size="small" color={row.status === 'ERROR' ? 'error' : row.status === 'PENDING_APPROVAL' ? 'warning' : 'default'} label={exclusion(sheet, row.rowNumber) ? 'Excluida' : { VALID: 'Válida', ERROR: 'Error', EXISTING: 'Existente', PENDING_APPROVAL: 'Pendiente de aprobación' }[row.status] || row.status} /></TableCell><TableCell sx={{ minWidth: 220, overflowWrap: 'anywhere' }}><Typography variant="body2">{Object.entries(row.data || {}).filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`).join(' · ')}</Typography>{row.issues?.map((issue, index) => <Typography key={index} variant="body2" color={row.status === 'ERROR' ? 'error.main' : 'text.secondary'} mt={0.5}>{issue}</Typography>)}</TableCell></TableRow>)}
        </TableBody></Table></TableContainer>
        {!rows.length && <Typography color="text.secondary" py={2}>No hay filas para mostrar en esta hoja.</Typography>}
        <Divider sx={{ my: 3 }} />
        <Alert severity="info" sx={{ mb: 2 }}>El personal recibirá una invitación individual de activación. Las clases necesitan un entrenador activo: importa personal, activa las invitaciones y después importa las clases. Las fichas de miembros no generan cuentas de app ni aceptaciones legales.</Alert>
        <Stack direction="row" alignItems="flex-start" gap={1}><Checkbox checked={confirmed} disabled={busy || !preview.readyForImport || needsValidation} onChange={(_, value) => setConfirmed(value)} inputProps={{ 'aria-label': 'Confirmo el ámbito y las filas que se crearán' }} /><Typography variant="body2" pt={1}>Revisé el ámbito y las filas incluidas. Confirmo su creación y las invitaciones de activación del personal. Las empresas nuevas seguirán pendientes de afiliación y aprobación.</Typography></Stack>
        <Stack direction="row" gap={1.5} mt={2} flexWrap="wrap"><Button variant="outlined" disabled={busy} onClick={analyze}>Volver a validar</Button><Button variant="contained" disabled={busy || !preview.readyForImport || needsValidation || !confirmed} onClick={apply}>Confirmar importación</Button></Stack>
      </Box>}
      {result && <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, p: { xs: 2, sm: 3 } }}>
        <Alert severity={result.totalStaged ? 'warning' : 'success'} sx={{ mb: 3 }}>{result.totalStaged ? 'Lote procesado con empresas pendientes de aprobación.' : 'Importación confirmada.'}</Alert>
        <Typography variant="h6" mb={2}>Resultado del lote</Typography>
        <Typography>{result.totalInserted} registros creados · {result.totalSkipped} omitidos · {result.totalStaged || 0} empresas pendientes · {result.totalErrors} errores</Typography>
        {Object.entries(result.insertedByEntity || {}).map(([entity, count]) => <Typography key={entity} color="text.secondary" mt={1}>{entity}: {count}</Typography>)}
        {result.executionLogs?.map((message, index) => <Typography key={index} variant="body2" color="text.secondary" mt={1.5}>{message}</Typography>)}
        <Stack direction="row" gap={1.5} mt={3}><Button variant="outlined" onClick={() => { setFile(null); setPreview(null); setDecisions([]); setResult(null); setError(''); }}>Importar otro archivo</Button><Button onClick={loadHistory}>Ver historial</Button></Stack>
      </Box>}
    </Stack>}
    {tab === 1 && <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}><Typography variant="h6">Historial de tu ámbito</Typography><Button disabled={busy} onClick={loadHistory}>Actualizar</Button></Stack>
      {!history.length && !busy && <Typography color="text.secondary">Aún no hay lotes registrados en este ámbito.</Typography>}
      <Stack spacing={3}>{history.map(item => <Box key={item.id} sx={{ pb: 2, borderBottom: 1, borderColor: 'divider' }}><Stack direction="row" gap={1.5} justifyContent="space-between" flexWrap="wrap"><Typography fontWeight={650} sx={{ overflowWrap: 'anywhere' }}>{item.filename}</Typography><Chip label={item.status} size="small" color={item.status === 'FAILED' ? 'error' : item.status.includes('PENDING') ? 'warning' : 'success'} variant="outlined" /></Stack><Typography variant="body2" color="text.secondary" mt={1}>{item.actor} · {item.timestamp}</Typography><Typography variant="body2" mt={1}>{item.summary}</Typography></Box>)}</Stack>
    </Box>}
  </Box>;
}
