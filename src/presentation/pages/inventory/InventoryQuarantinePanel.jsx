import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, LinearProgress, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { QUARANTINE_ACTIONS, QUARANTINE_STATES, quarantineQuery, quarantineCommand, restoreQuarantineCommand, quarantineStorageKey } from '../../../domain/model/inventoryQuarantine.js';

const time = value => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
const empty = () => ({ action: '', quantity: '', reason: '', reference: '', inspected: false, eligibleForSale: false });
export default function InventoryQuarantinePanel({ user, token, scope }) {
  const { inventoryQuarantine: service, uiPreferences, config } = useApplicationServices();
  const [filters, setFilters] = useState({ state: 'OPEN', query: '', page: 0, size: 25 }), [applied, setApplied] = useState(filters);
  const [page, setPage] = useState({ items: [], hasNext: false }), [shownQuery, setShownQuery] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0), [selected, setSelected] = useState(''), [detail, setDetail] = useState({ loading: false, value: null, error: '' });
  const [fields, setFields] = useState(empty), [proposal, setProposal] = useState(null), [saving, setSaving] = useState(false), [writeError, setWriteError] = useState(''), [notice, setNotice] = useState('');
  const [restored] = useState(() => {
    try { const key = quarantineStorageKey(user?.id || user?.accountId, scope, config.apiBaseUrl), raw = uiPreferences.readTabSetting(key); return { key, command: raw ? restoreQuarantineCommand(JSON.parse(raw), scope) : null, error: '' }; }
    catch { return { key: null, command: null, error: 'No pudimos recuperar la inspección guardada. Consulta el historial antes de liberar unidades.' }; }
  });
  const [pending, setPending] = useState(restored.command), mounted = useRef(true), guard = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('');
    service.list(scope, applied, token, controller.signal).then(value => { if (!controller.signal.aborted) { setPage(value); setShownQuery(applied); } })
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [service, scope, applied, token, refresh]);
  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController(); setDetail({ loading: true, value: null, error: '' }); setFields(empty()); setProposal(null);
    service.detail(selected, scope, token, controller.signal).then(value => { if (!controller.signal.aborted) setDetail({ loading: false, value, error: '' }); })
      .catch(failure => { if (!controller.signal.aborted) setDetail({ loading: false, value: null, error: failure.message }); });
    return () => controller.abort();
  }, [service, selected, scope, token, refresh]);
  const batch = detail.value?.batch, locked = saving || Boolean(pending) || Boolean(restored.error);
  function apply(event) { event.preventDefault(); try { setApplied(quarantineQuery({ ...filters, page: 0 })); } catch (failure) { setError(failure.message); } }
  function prepare(event) {
    event.preventDefault(); if (locked || !batch?.canReview) return; setWriteError('');
    try { setProposal(quarantineCommand(scope, batch, fields, globalThis.crypto.randomUUID())); }
    catch (failure) { setWriteError(failure.message); }
  }
  async function confirm(command) {
    if (!command || guard.current || !restored.key) return;
    try { uiPreferences.writeTabSetting(restored.key, JSON.stringify(command)); }
    catch { setWriteError('No se pudo conservar el intento. No se envió la inspección.'); return; }
    guard.current = true; setSaving(true); setPending(command); setWriteError('');
    try {
      await service.review(command, scope, token); if (!mounted.current) return;
      uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setFields(empty());
      setNotice(command.payload.action === 'RELEASE' ? 'Liberación registrada con una sola entrada de Kardex. El estado y la publicación del producto se conservan.' : command.payload.action === 'DISCARD' ? 'Baja registrada sin incrementar stock vendible.' : 'Inspección registrada. Las unidades continúan retenidas y no se sumaron ni descontaron otra vez.');
      setRefresh(value => value + 1);
    } catch (failure) {
      if (!mounted.current) return;
      if ([400, 409].includes(failure.status) && !failure.uncertain) {
        try { uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setRefresh(value => value + 1); }
        catch { setWriteError('No se pudo limpiar el intento rechazado. Consérvalo para recuperar su estado.'); return; }
      }
      setWriteError(failure.message || 'Consulta el historial y recupera la misma inspección antes de liberar unidades.');
    } finally { guard.current = false; if (mounted.current) setSaving(false); }
  }
  return <Stack component="section" sx={{ gap: 2.5, minWidth: 0 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between' }}><Typography variant="h6">Cuarentena de productos devueltos</Typography><Button disabled={loading || saving || Boolean(proposal)} onClick={() => setRefresh(value => value + 1)} startIcon={<Icon name="refresh" />}>Actualizar cuarentena</Button></Stack>
    <Alert severity="info">Cuarentena queda fuera de venta hasta una inspección explícita. Liberar incrementa stock vendible; Baja lo retira del saldo retenido sin aumentar venta. Mantener retenido solo documenta la revisión. No modifica pagos, reembolsos o disputas.</Alert>
    <Box component="form" onSubmit={apply} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 1fr auto' }, gap: 2 }}>
      <TextField label="Producto, pedido o código de lote" value={filters.query} onChange={event => setFilters({ ...filters, query: event.target.value })} disabled={saving} slotProps={{ htmlInput: { maxLength: 80 } }} />
      <TextField select label="Estado del lote" value={filters.state} onChange={event => setFilters({ ...filters, state: event.target.value })} disabled={saving}>{Object.entries(QUARANTINE_STATES).map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}</TextField>
      <Button type="submit" variant="contained" disabled={saving} startIcon={<Icon name="search" />}>Aplicar filtros</Button>
    </Box>
    <Typography variant="body2">Filtro aplicado: {QUARANTINE_STATES[applied.state]}{applied.query ? ` · ${applied.query}` : ''}.</Typography>
    {loading && <LinearProgress aria-label="Consultando cuarentena" />}{error && <Alert severity="error">{error}</Alert>}
    {page.items.length > 0 && shownQuery && (error || loading) && <Typography>Se conserva la consulta anterior: {QUARANTINE_STATES[shownQuery.state]}{shownQuery.query ? ` · ${shownQuery.query}` : ''}, página {shownQuery.page + 1}. Actualiza antes de actuar.</Typography>}
    {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}{restored.error && <Alert severity="error">{restored.error}</Alert>}{writeError && <Alert severity="error">{writeError}</Alert>}
    {pending && <Alert severity="warning" action={<Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}><Button disabled={saving} onClick={() => setSelected(pending.batchId)}>Ver lote pendiente</Button><Button disabled={saving} onClick={() => confirm(pending)} startIcon={<Icon name="refresh" />}>Recuperar mismo intento</Button></Stack>}>Hay una inspección pendiente de confirmar. Conserva su lote, decisión y unidades; no registres otra salida en su lugar.</Alert>}
    {!loading && !error && page.items.length === 0 && <Typography>No hay lotes de cuarentena con estos filtros en la sede seleccionada.</Typography>}
    {page.items.length > 0 && <TableContainer><Table size="small" aria-label="Lotes de cuarentena"><TableHead><TableRow>{['Lote / producto', 'Origen', 'Recibido (Lima)', 'Originales', 'Liberadas', 'Baja', 'Retenidas', 'Inspección'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{page.items.map(row => <TableRow key={row.id}><TableCell>{row.code}<Typography>{row.product}</Typography><Typography variant="body2">{row.presentation}</Typography></TableCell><TableCell>{row.orderNumber}<Typography variant="body2">{row.returnCode}</Typography></TableCell><TableCell>{time(row.receivedAt)}</TableCell>{[row.original, row.released, row.discarded, row.remaining].map((amount, index) => <TableCell key={index}>{amount}</TableCell>)}<TableCell><Button disabled={loading || saving || Boolean(error) || Boolean(proposal)} onClick={() => setSelected(row.id)} startIcon={<Icon name="eye" />}>Ver detalle</Button></TableCell></TableRow>)}</TableBody></Table></TableContainer>}
    <Stack direction="row" sx={{ gap: 2, justifyContent: 'space-between', flexWrap: 'wrap' }}><Button disabled={loading || saving || Boolean(error) || applied.page === 0} onClick={() => setApplied(value => ({ ...value, page: value.page - 1 }))}>Anterior</Button><Typography>Página {applied.page + 1} · {page.items.length} lotes en esta página</Typography><Button disabled={loading || saving || Boolean(error) || !page.hasNext} onClick={() => setApplied(value => ({ ...value, page: value.page + 1 }))}>Siguiente</Button></Stack>
    <Dialog open={Boolean(selected)} onClose={() => !saving && setSelected('')} fullWidth maxWidth="md" aria-labelledby="quarantine-detail-title"><DialogTitle id="quarantine-detail-title">Inspección · {batch?.code || 'Lote seleccionado'}</DialogTitle><DialogContent dividers><Stack sx={{ gap: 2 }}>
      {detail.loading && <LinearProgress aria-label="Consultando inspecciones" />}{detail.error && <Alert severity="error" action={<Button onClick={() => setRefresh(value => value + 1)}>Reintentar detalle</Button>}>{detail.error} El listado sigue disponible.</Alert>}
      {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
      {restored.error && <Alert severity="error">{restored.error}</Alert>}
      {writeError && <Alert severity="error">{writeError}</Alert>}
      {pending && <Alert severity="warning" action={<Button disabled={saving} onClick={() => pending.batchId === selected ? confirm(pending) : setSelected(pending.batchId)} startIcon={<Icon name="refresh" />}>{pending.batchId === selected ? 'Recuperar mismo intento' : 'Ver lote pendiente'}</Button>}>Inspección pendiente de CUA-{pending.batchId.slice(0, 8).toUpperCase()}: {QUARANTINE_ACTIONS[pending.payload.action]}, {pending.payload.quantity} unidades. No registres otra salida hasta recuperar su resultado.</Alert>}
      {batch && <><Typography variant="h6">{batch.product}</Typography><Typography>{batch.presentation} · Pedido {batch.orderNumber} · {batch.returnCode}</Typography><Typography>Originales: {batch.original} · Liberadas: {batch.released} · Baja: {batch.discarded} · Retenidas: {batch.remaining}</Typography>
        {!batch.canReview && <Alert severity="info">{batch.remaining === 0 ? 'Este lote ya no tiene unidades retenidas.' : 'Consulta autorizada. La revisión requiere gerente o encargado de inventario con permiso de ajuste y piloto habilitado.'}</Alert>}
        {batch.canReview && <Stack component="form" onSubmit={prepare} sx={{ gap: 2 }}>
          <TextField select required label="Decisión de inspección" value={fields.action} onChange={event => setFields({ ...fields, action: event.target.value, inspected: false, eligibleForSale: false })} disabled={locked}><MenuItem value="">Selecciona una decisión</MenuItem>{Object.entries(QUARANTINE_ACTIONS).map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}</TextField>
          <TextField label="Unidades inspeccionadas" value={fields.quantity} onChange={event => { if (/^\d{0,10}$/.test(event.target.value)) setFields({ ...fields, quantity: event.target.value }); }} required disabled={locked} helperText={`Máximo ${batch.remaining} unidades enteras del saldo actual.`} slotProps={{ htmlInput: { inputMode: 'numeric', pattern: '[0-9]*', maxLength: 10 } }} />
          <TextField label="Referencia del acta de inspección" value={fields.reference} onChange={event => setFields({ ...fields, reference: event.target.value })} required disabled={locked} helperText="8–100 caracteres. No repitas la misma decisión y acta para el mismo lote." slotProps={{ htmlInput: { minLength: 8, maxLength: 100 } }} />
          <TextField label="Resultado y motivo de la inspección" value={fields.reason} onChange={event => setFields({ ...fields, reason: event.target.value })} required disabled={locked} multiline minRows={2} slotProps={{ htmlInput: { minLength: 8, maxLength: 500 } }} />
          <FormControlLabel control={<Checkbox checked={fields.inspected} onChange={event => setFields({ ...fields, inspected: event.target.checked })} disabled={locked} />} label="Realicé la inspección física y comprobé la evidencia declarada" />
          {fields.action === 'RELEASE' && <FormControlLabel control={<Checkbox checked={fields.eligibleForSale} onChange={event => setFields({ ...fields, eligibleForSale: event.target.checked })} disabled={locked} />} label="Comprobé integridad, sellado y vigencia: estas unidades son aptas para venta" />}
          {fields.action === 'RETAIN' && <Typography variant="body2">Las unidades inspeccionadas seguirán retenidas. Esta revisión no se suma como otra recepción ni reduce el saldo.</Typography>}
          <Button type="submit" variant="outlined" disabled={locked || !fields.action || !fields.inspected || fields.action === 'RELEASE' && !fields.eligibleForSale} startIcon={<Icon name="check-circle" />}>Revisar decisión</Button>
        </Stack>}
        <Typography variant="subtitle1">Historial de inspecciones</Typography>
        {detail.value.history.length === 0 ? <Typography>Todavía no hay inspecciones registradas.</Typography> : <TableContainer><Table size="small" aria-label="Historial de cuarentena"><TableHead><TableRow>{['Revisión / fecha', 'Decisión', 'Unidades', 'Referencia', 'Motivo'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{detail.value.history.map(row => <TableRow key={row.id}><TableCell>{row.code}<Typography variant="body2">{time(row.recordedAt)}</Typography></TableCell><TableCell>{QUARANTINE_ACTIONS[row.action]}</TableCell><TableCell>{row.quantity}</TableCell><TableCell>{row.referenceMasked}</TableCell><TableCell sx={{ overflowWrap: 'anywhere', maxWidth: 320 }}>{row.reason}</TableCell></TableRow>)}</TableBody></Table></TableContainer>}
        {detail.value.hasMore && <Typography variant="body2">Se muestran las 100 inspecciones más recientes. El saldo incluye todo el historial.</Typography>}
      </>}
    </Stack></DialogContent><DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button disabled={saving} onClick={() => setSelected('')}>Cerrar detalle</Button></DialogActions></Dialog>
    <Dialog open={Boolean(proposal)} onClose={() => !saving && setProposal(null)} fullWidth maxWidth="sm" aria-labelledby="quarantine-confirm-title"><DialogTitle id="quarantine-confirm-title">Confirmar inspección</DialogTitle><DialogContent><Stack sx={{ gap: 2, pt: 1 }}><Typography>{QUARANTINE_ACTIONS[proposal?.payload.action]} · {proposal?.payload.quantity} unidades</Typography><Typography>{proposal?.payload.reason}</Typography><Typography>{proposal?.payload.action === 'RELEASE' ? 'Se incrementará el stock vendible y se guardará una entrada única en Kardex, conservando el estado y publicación del producto.' : proposal?.payload.action === 'DISCARD' ? 'Se descontarán unidades del saldo retenido sin sumarlas a venta.' : 'Las unidades seguirán retenidas; solo se documentará esta revisión.'}</Typography><Typography variant="body2">Un resultado perdido se recupera con este mismo intento. No se modifican pagos o disputas financieras.</Typography>{writeError && <Alert severity="error">{writeError}</Alert>}</Stack></DialogContent><DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button disabled={saving} onClick={() => setProposal(null)}>Volver</Button><Button variant="contained" disabled={saving} onClick={() => confirm(pending || proposal)} startIcon={<Icon name="check-circle" />}>{saving ? 'Registrando…' : pending ? 'Recuperar mismo intento' : 'Confirmar decisión'}</Button></DialogActions></Dialog>
  </Stack>;
}
