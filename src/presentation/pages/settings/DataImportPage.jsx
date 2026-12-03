import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Checkbox, Chip, FormControlLabel, LinearProgress, MenuItem, Paper, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';

import { ImportBatches, ImportReview, importStatus, importStatusColor, saveImportFile } from './DataImportReview.jsx';
import { updateImportDecision, toggleImportExclusion } from '../../../domain/policy/importCorrections.js';
import { hasPermission, isSuperAdminAccount } from '../../../domain/policy/permissionsService.js';
import ImportCompanyLinkDialog from './ImportCompanyLinkDialog.jsx';
import MemberExportPanel from './MemberExportPanel.jsx';

const scopeLabels = {
  GLOBAL_MULTIEMPRESA: 'Global multiempresa',
  EMPRESA: 'Por empresa',
  SEDE: 'Por sede',
};

export default function DataImportPage({ scope = {} }) {
  const { token, user } = useAuth();
  return <ImportCenter key={JSON.stringify([token, user?.id, scope.organizationId, scope.branchId])} token={token} context={scope} />;
}

function ImportCenter({ token, context }) {
  const { getDataImportScopesApi } = useApplicationServices().dataImport;

  const [catalog, setCatalog] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getDataImportScopesApi(token, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setCatalog(data);
          setLoadError('');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError('No se pudieron consultar tus ámbitos autorizados.');
      });
    return () => controller.abort();
  }, [token, attempt]);

  if (loadError) return <Alert severity="error" action={<Button color="inherit" onClick={() => { setLoadError(''); setAttempt(value => value + 1); }}>Reintentar</Button>}>{loadError}</Alert>;
  if (!catalog) return <LinearProgress aria-label="Consultando ámbitos autorizados" />;
  if (!catalog.scopes?.length) return <Alert severity="info">Tu cuenta no tiene ámbitos disponibles para importar.</Alert>;
  return <ImportScopeSelector catalog={catalog} token={token} context={context} />;
}

function ImportScopeSelector({ catalog, token, context }) {
  const companies = catalog.companies ?? [];
  const [selectedScope, setSelectedScope] = useState(catalog.scopes.includes(catalog.defaultScope) ? catalog.defaultScope : catalog.scopes[0]);
  const [companyId, setCompanyId] = useState(() => (
    companies.find(item => item.organizationId === context.organizationId)?.organizationId || (companies.length === 1 ? companies[0].organizationId : '')
  ));
  const company = companies.find(item => item.organizationId === companyId);
  const branches = company?.branches ?? [];
  const [branchId, setBranchId] = useState(() => (
    branches.find(item => item.branchId === context.branchId)?.branchId || (branches.length === 1 ? branches[0].branchId : '')
  ));
  const branch = branches.find(item => item.branchId === branchId);
  const global = selectedScope === 'GLOBAL_MULTIEMPRESA';
  const atBranch = selectedScope === 'SEDE';
  const ready = global || (company && (!atBranch || branch));
  const scope = global
    ? { scope: selectedScope }
    : { scope: selectedScope, organizationId: company?.organizationId, branchId: atBranch ? branch?.branchId : undefined };

  return <Stack sx={{ gap: 3, minWidth: 0 }}>
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Typography component="h2" variant="h6" sx={{ mb: 1 }}>Ámbito de importación</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {global ? 'El servidor identifica la empresa y la sede de cada fila por sus códigos.' :
          atBranch ? 'Las filas deben pertenecer a la sede autorizada.' :
            'El archivo puede abarcar varias sedes de la empresa autorizada.'}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
        <TextField select fullWidth label="Alcance" value={selectedScope} onChange={event => setSelectedScope(event.target.value)}>
          {catalog.scopes.map(value => <MenuItem key={value} value={value}>{scopeLabels[value] || value}</MenuItem>)}
        </TextField>
        {!global && <TextField select fullWidth label="Empresa de importación" value={companyId} onChange={event => {
          const id = event.target.value;
          setCompanyId(id);
          const options = companies.find(item => item.organizationId === id)?.branches ?? [];
          setBranchId(options.length === 1 ? options[0].branchId : '');
        }}>
          <MenuItem value="">Selecciona una empresa</MenuItem>
          {companies.map(item => <MenuItem key={item.organizationId} value={item.organizationId}>{item.name} · {item.code}</MenuItem>)}
        </TextField>}
        {atBranch && <TextField select fullWidth label="Sede de importación" value={branchId} disabled={!company} onChange={event => setBranchId(event.target.value)}>
          <MenuItem value="">Selecciona una sede</MenuItem>
          {branches.map(item => <MenuItem key={item.branchId} value={item.branchId}>{item.name} · {item.code}</MenuItem>)}
        </TextField>}
      </Box>
    </Paper>
    {ready ? <ImportWorkspace key={JSON.stringify(scope)} scope={scope} token={token} /> :
      <Alert severity="info">{!company ? 'Selecciona una empresa para ver la plantilla y el historial de ese ámbito.' :
        branches.length ? 'Selecciona una sede para ver su plantilla y su historial.' : 'La empresa seleccionada no tiene sedes disponibles para importar.'}</Alert>}
  </Stack>;
}

function ImportWorkspace({ scope, token }) {
  const { user } = useAuth();
  const { downloadCorrectedDataImportApi, previewDataImportApi, confirmDataImportApi, downloadDataImportTemplate, getDataImportHistoryApi, getDataImportBatchApi } = useApplicationServices().dataImport;

  const [tab, setTab] = useState(0);
  const [template, setTemplate] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [decisions, setDecisions] = useState([]);
  const [needsValidation, setNeedsValidation] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState(null);
  const [detail, setDetail] = useState(null);
  const [linkCompany, setLinkCompany] = useState('');
  const [resuming, setResuming] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const pending = useRef(null);
  const picker = useRef(null);

  useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
  }, []);

  async function run(label, task) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(label);
    setError('');
    try {
      await task(controller.signal);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message);
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy('');
      }
    }
  }

  function chooseFile(next) {
    setError('');
    if (next && (!/\.xlsx$/i.test(next.name) || !next.size || next.size > 5 * 1024 * 1024)) {
      setError('Selecciona un archivo XLSX de hasta 5 MB.');
      return;
    }
    if (resuming && next && next.name !== resuming.filename) {
      setError('Selecciona el archivo original del lote o abre una importación nueva.');
      return;
    }
    setFile(next);
    setPreview(null);
    setDecisions(resuming?.decisions ?? []);
    setResult(null);
    setConfirmed(false);
    setNeedsValidation(false);
  }

  function toggleRow(sheetName, rowNumber) {
    setDecisions(current => toggleImportExclusion(current, sheetName, rowNumber));
    setNeedsValidation(true);
    setConfirmed(false);
  }

  function correctRows(changes) {
    setDecisions(current => changes.reduce((choices, row) => updateImportDecision(choices, row.sheetName, row.rowNumber, row.fieldOverrides), current));
    setNeedsValidation(true);
    setConfirmed(false);
  }

  function downloadCorrected() {
    if (!preview?.previewHash || needsValidation) return;
    run('Preparando archivo corregido', async signal => {
      const blob = await downloadCorrectedDataImportApi(file, token, scope, decisions, preview.previewHash, signal);
      if (!signal.aborted) saveImportFile(blob, 'GYMVIP_CORREGIDO.xlsx');
    });
  }

  function analyze() {
    if (!file) return;
    run('Validando archivo', async signal => {
      setConfirmed(false);
      setNeedsValidation(true);
      const response = await previewDataImportApi(file, token, scope, decisions, signal);
      if (signal.aborted) return;
      if (resuming && response?.resumedBatchId !== resuming.id) {
        setPreview(null);
        throw new Error('El archivo o las exclusiones no coinciden con el lote original.');
      }
      setPreview(response);
      setNeedsValidation(false);
    });
  }

  const canConfirm = Boolean(preview?.readyForImport && preview?.previewHash && !needsValidation && !busy);

  function apply() {
    if (!canConfirm || !confirmed || !file) return;
    run('Confirmando lote', async signal => {
      setConfirmed(false);
      setNeedsValidation(true);
      const response = await confirmDataImportApi(file, 'CREATE_ONLY', decisions, token, scope, preview.previewHash, undefined, signal);
      if (!signal.aborted) setResult(response);
    });
  }

  function download(type) {
    run('Preparando plantilla', async signal => {
      const blob = await downloadDataImportTemplate(type, token, scope, signal, template);
      if (!signal.aborted) saveImportFile(blob, ['GYMVIP', scope.scope, template, type].filter(Boolean).join('_') + '.xlsx');
    });
  }

  function loadHistory() {
    setTab(1);
    run('Consultando historial', async signal => {
      const response = await getDataImportHistoryApi(token, scope, signal);
      if (!signal.aborted) setHistory(Array.isArray(response) ? response : []);
    });
  }

  function openBatch(item) {
    run('Consultando detalle', async signal => {
      const response = await getDataImportBatchApi(item.id, token, scope, signal);
      if (!signal.aborted) setDetail({ ...item, ...response });
    });
  }

  function resumeBatch() {
    setResuming(detail);
    setFile(null);
    setPreview(null);
    setDecisions(detail.decisions ?? []);
    setResult(null);
    setConfirmed(false);
    setNeedsValidation(false);
    setError('');
    setTab(0);
  }

  return <Stack sx={{ gap: 2.5, minWidth: 0 }}>
    <Tabs value={tab} onChange={(_, value) => value === 1 ? loadHistory() : setTab(value)} aria-label="Centro de importación" variant="scrollable" scrollButtons="auto">
      <Tab id="import-file-tab" aria-controls="import-file-panel" label="Importar archivo" disabled={Boolean(busy)} />
      <Tab id="import-history-tab" aria-controls="import-history-panel" label="Historial" disabled={Boolean(busy)} />
      <Tab id="import-export-tab" aria-controls="import-export-panel" label="Exportar datos" disabled={Boolean(busy)} />
    </Tabs>
    {busy && <LinearProgress aria-label={busy} />}
    {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
    {tab === 0 ? <Stack role="tabpanel" id="import-file-panel" aria-labelledby="import-file-tab" sx={{ gap: 2.5, minWidth: 0 }}>
      {resuming && <Alert severity="info" action={<Button color="inherit" disabled={Boolean(busy)} onClick={() => {
        setResuming(null);
        chooseFile(null);
        setDecisions([]);
      }}>Nuevo lote</Button>} sx={{ overflowWrap: 'anywhere' }}>
        Continuar {resuming.filename}. Selecciona el archivo original. Decisiones recuperadas para volver a validar: {resuming.decisions?.length ?? 0}.
      </Alert>}
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography component="h2" variant="h6" sx={{ mb: 1 }}>Prepara el archivo</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Usa la plantilla de este ámbito. Se omiten los registros existentes y se conservan sus datos.</Typography>
        <TextField select fullWidth label="Datos de la plantilla" value={template} disabled={Boolean(busy)} onChange={event => setTemplate(event.target.value)} sx={{ maxWidth: 320, mb: 2 }}>
          <MenuItem value="">Todos los datos autorizados</MenuItem>
          {hasPermission(user, 'employees.create') && <MenuItem value="PERSONAL">Personal</MenuItem>}
          {hasPermission(user, 'inventory.adjust') && <MenuItem value="INVENTARIO">Inventario inicial</MenuItem>}
        </TextField>
        {template === 'INVENTARIO' && <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Usa el código de barras de un suplemento existente en cada sede. La carga inicial conserva el stock ya registrado.</Typography>}
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', mb: 2 }}>
          <Button variant="outlined" disabled={Boolean(busy)} onClick={() => download('empty')}>Descargar plantilla</Button>
          <Button disabled={Boolean(busy)} onClick={() => download('example')}>Descargar ejemplo</Button>
          <Button disabled={Boolean(busy)} onClick={() => download('demo')}>Descargar datos de demostración</Button>
        </Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, alignItems: { sm: 'center' } }}>
          <Button variant="outlined" disabled={Boolean(busy)} onClick={() => picker.current?.click()}>Seleccionar XLSX</Button>
          <input ref={picker} type="file" hidden accept=".xlsx" disabled={Boolean(busy)} onChange={event => {
            const next = event.target.files?.[0];
            event.target.value = '';
            if (next) chooseFile(next);
          }} />
          <Typography variant="body2" color="text.secondary" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
            {file ? file.name + ' · ' + Math.ceil(file.size / 1024) + ' KB' : 'Hasta 5 MB y 2000 filas. Usa valores sin fórmulas ni macros.'}
          </Typography>
          <Button variant="contained" disabled={!file || Boolean(busy) || Boolean(result)} onClick={analyze}>{preview ? 'Volver a validar' : 'Validar archivo'}</Button>
        </Stack>
      </Paper>
      {preview && !result && <>
        <ImportReview preview={preview} decisions={decisions} busy={Boolean(busy)} onToggle={toggleRow} onCorrect={correctRows} />
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography component="h2" variant="h6" sx={{ mb: 1 }}>Confirmar lote</Typography>
          {needsValidation && <Alert severity="warning" sx={{ mb: 2 }}>Hay cambios pendientes. Vuelve a validar las correcciones y exclusiones antes de confirmar o descargar.</Alert>}
          {!preview.readyForImport && !needsValidation && <Alert severity="info" sx={{ mb: 2 }}>{preview.invalidRecords > 0 ? 'Revisa las filas con errores. Puedes corregir campos permitidos o excluir filas y volver a validar.' : 'El lote espera sus dependencias. Completa la aprobación empresarial o la activación del entrenador mediante sus procedimientos autorizados y vuelve a validar.'}</Alert>}
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>El personal se registra pendiente de activación. Las empresas nuevas requieren aprobación y las clases necesitan un entrenador activo.</Typography>
          <FormControlLabel control={<Checkbox checked={confirmed} disabled={!canConfirm} onChange={(_, value) => setConfirmed(value)} />} label="Revisé el ámbito y las filas incluidas." />
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, mt: 2 }}>
            <Button variant="outlined" disabled={Boolean(busy)} onClick={analyze}>Volver a validar</Button>
            <Button variant="outlined" disabled={Boolean(busy) || needsValidation || !preview.previewHash} onClick={downloadCorrected}>Descargar XLSX corregido</Button>
            <Button variant="contained" disabled={!canConfirm || !confirmed} onClick={apply}>Confirmar importación</Button>
          </Stack>
        </Paper>
      </>}
      {result && <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography component="h2" variant="h6" sx={{ mb: 1 }}>Resultado del lote</Typography>
        <Alert severity={importStatusColor(result.status, result)} sx={{ mb: 2 }}>{importStatus(result.status, result)}</Alert>
        <Typography variant="body2" sx={{ mb: 2 }}>{result.totalInserted ?? 0} creados · {result.totalSkipped ?? 0} omitidos · {result.totalErrors ?? 0} con error</Typography>
        {!!result.totalStaged && <Typography variant="body2" sx={{ mb: 2 }}>{result.totalStaged} empresas pendientes de aprobación</Typography>}
        <ImportBatches batches={result.batches} />
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1, mt: 2 }}>
          <Button variant="outlined" onClick={() => { setResuming(null); chooseFile(null); setDecisions([]); }}>Importar otro archivo</Button>
          <Button onClick={loadHistory}>Ver historial</Button>
        </Stack>
      </Paper>}
    </Stack> : tab === 1 ? <Paper variant="outlined" role="tabpanel" id="import-history-panel" aria-labelledby="import-history-tab" sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1, alignItems: { sm: 'center' }, justifyContent: 'space-between', mb: 2 }}>
        <Typography component="h2" variant="h6">Historial del ámbito</Typography>
        <Button variant="outlined" disabled={Boolean(busy)} onClick={loadHistory}>Actualizar historial</Button>
      </Stack>
      {history?.length === 0 && <Typography color="text.secondary">Aún no hay lotes en este ámbito.</Typography>}
      <Stack sx={{ gap: 1.5 }}>
        {history?.map(item => <Box key={item.id} sx={{ py: 1.5, borderBottom: 1, borderColor: 'divider', minWidth: 0 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ alignItems: { xs: 'flex-start', sm: 'center' }, gap: 1, justifyContent: 'space-between' }}>
            <Typography sx={{ fontWeight: 650, overflowWrap: 'anywhere' }}>{item.filename}</Typography>
            <Chip label={importStatus(item.status, item)} size="small" color={importStatusColor(item.status, item)} variant="outlined" />
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>{item.summary}</Typography>
          {item.timestamp && <Typography variant="caption" color="text.secondary">{new Date(item.timestamp).toLocaleString('es-PE', { timeZone: 'America/Lima' })}</Typography>}
          <Button disabled={Boolean(busy)} onClick={() => openBatch(item)} aria-label={'Ver lote ' + item.filename}>Ver lote</Button>
        </Box>)}
      </Stack>
      {detail && <Box sx={{ pt: 3 }} aria-live="polite">
        <Typography component="h3" variant="subtitle1" sx={{ mb: 1, overflowWrap: 'anywhere' }}>{detail.filename}</Typography>
        <ImportBatches batches={detail.batches} onCompanyLink={detail.resumable && scope.scope === 'GLOBAL_MULTIEMPRESA' && isSuperAdminAccount(user) ? setLinkCompany : undefined} />
        {detail.resumable === true &&
          <Button sx={{ mt: 2 }} color="primary" variant="contained" disabled={Boolean(busy)} onClick={resumeBatch}>Continuar lote</Button>}
      </Box>}
    </Paper> : <Box role="tabpanel" id="import-export-panel" aria-labelledby="import-export-tab" sx={{ minWidth: 0 }}>
      <MemberExportPanel token={token} scope={scope} user={user} />
    </Box>}
    {linkCompany && detail && <ImportCompanyLinkDialog batchId={detail.id} companyCode={linkCompany} token={token} onClose={() => setLinkCompany('')} />}
  </Stack>;
}
