import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { RECONCILIATION_STATES, PAYMENT_PROOFS, reconciliationQuery, reconciliationLink, restoreReconciliationLink, reconciliationStorageKey } from '../../../domain/model/orderReconciliation.js';
import { formatCurrencyPen } from '../../../shared/utils/formatters.js';
import OrderRefundPanel from './OrderRefundPanel.jsx';

const time = value => value ? new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Pendiente';
const money = value => value == null ? 'Pendiente' : formatCurrencyPen(value);
const gateway = { CREATING: 'Preparando', UNKNOWN: 'Sin confirmación', PENDING: 'Pendiente', PAID: 'Confirmado por proveedor', REVIEW: 'En revisión', EXPIRED: 'Vencido' };
const reviewLabels = { refunded: 'Devolución observada', manual_refund: 'Devolución declarada por personal', charged_back: 'Contracargo observado', in_mediation: 'Disputa en curso', multiple_payments: 'Identidades de pago diferentes', refund_requested: 'Devolución solicitada', cancel_requested: 'Cancelación solicitada', OTHER: 'Revisión financiera requerida' };
function initialQuery() {
  const until = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Lima' });
  const from = new Date(Date.parse(until) - 7 * 86400000).toISOString().slice(0, 10);
  return { from, until, state: 'ALL', source: 'ALL', query: '', page: 0, size: 25 };
}
export default function OrderReconciliationPanel({ user, token, scope }) {
  const { orderReconciliation: service, uiPreferences, config } = useApplicationServices();
  const [filters, setFilters] = useState(initialQuery), [applied, setApplied] = useState(initialQuery);
  const [page, setPage] = useState({ items: [], hasNext: false }), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [displayedQuery, setDisplayedQuery] = useState(null);
  const [refresh, setRefresh] = useState(0), [selected, setSelected] = useState(''), [detail, setDetail] = useState({ loading: false, value: null, error: '' });
  const [candidates, setCandidates] = useState({ loading: false, rows: [], error: '' }), [movement, setMovement] = useState(''), [reason, setReason] = useState('');
  const [proposal, setProposal] = useState(null), [saving, setSaving] = useState(false), [writeError, setWriteError] = useState(''), [notice, setNotice] = useState('');
  const [refundBusy, setRefundBusy] = useState(false);
  const [restored] = useState(() => {
    try { const key = reconciliationStorageKey(user?.id || user?.accountId, scope, config.apiBaseUrl), raw = uiPreferences.readTabSetting(key); return { key, command: raw ? restoreReconciliationLink(JSON.parse(raw), scope) : null, error: '' }; }
    catch { return { key: null, command: null, error: 'No pudimos recuperar el intento guardado. Consulta el estado antes de registrar otro vínculo.' }; }
  });
  const [pending, setPending] = useState(restored.command);
  const mounted = useRef(true), guard = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError('');
    service.list(scope, applied, token, controller.signal).then(value => { if (!controller.signal.aborted) { setPage(value); setDisplayedQuery(applied); } })
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [service, scope, applied, token, refresh]);
  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController(); setDetail({ loading: true, value: null, error: '' }); setMovement(''); setReason(''); setProposal(null);
    service.detail(selected, scope, token, controller.signal).then(value => { if (!controller.signal.aborted) setDetail({ loading: false, value, error: '' }); })
      .catch(failure => { if (!controller.signal.aborted) setDetail({ loading: false, value: null, error: failure.message }); });
    return () => controller.abort();
  }, [service, selected, scope, token, refresh]);
  const item = detail.value?.item;
  useEffect(() => {
    setCandidates({ loading: false, rows: [], error: '' });
    if (!item?.canLink) return;
    const controller = new AbortController(); setCandidates({ loading: true, rows: [], error: '' });
    service.candidates(item.orderId, scope, token, controller.signal).then(rows => { if (!controller.signal.aborted) setCandidates({ loading: false, rows, error: '' }); })
      .catch(failure => { if (!controller.signal.aborted) setCandidates({ loading: false, rows: [], error: failure.message }); });
    return () => controller.abort();
  }, [service, item?.orderId, item?.canLink, item?.revision, scope, token]);
  const locked = saving || refundBusy || Boolean(pending) || Boolean(restored.error);
  function apply(event) {
    event.preventDefault();
    try { setApplied(reconciliationQuery({ ...filters, page: 0 })); }
    catch (failure) { setError(failure.message); }
  }
  function prepare() {
    if (locked || !item?.canLink) return;
    setWriteError('');
    try { setProposal(reconciliationLink(scope, item, movement, reason, globalThis.crypto.randomUUID())); }
    catch (failure) { setWriteError(failure.message); }
  }
  async function send(command) {
    if (!command || guard.current || !restored.key) return;
    try { uiPreferences.writeTabSetting(restored.key, JSON.stringify(command)); }
    catch { setWriteError('No se pudo conservar el intento. No se envió el vínculo.'); return; }
    guard.current = true; setSaving(true); setPending(command); setWriteError('');
    try {
      await service.link(command, scope, token);
      if (!mounted.current) return;
      uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setNotice('Vínculo confirmado. El movimiento existente conserva su importe; no se sumó otro ingreso.'); setRefresh(value => value + 1);
    } catch (failure) {
      if (!mounted.current) return;
      if ([400, 409].includes(failure.status) && !failure.uncertain) {
        try { uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setRefresh(value => value + 1); }
        catch { setWriteError('No se pudo limpiar el intento rechazado. Consérvalo para recuperar su estado.'); return; }
      }
      setWriteError(failure.message);
    } finally { guard.current = false; if (mounted.current) setSaving(false); }
  }
  return <Stack component="section" sx={{ gap: 2.5, minWidth: 0 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', gap: 2 }}><Typography variant="h6">Conciliación de pedidos · app y POS</Typography><Button variant="outlined" disabled={loading || saving || refundBusy} onClick={() => setRefresh(value => value + 1)} startIcon={<Icon name="refresh" />}>Actualizar</Button></Stack>
    <Alert severity="info">Un registro de pago y su movimiento de caja representan el mismo ingreso: no deben sumarse dos veces. La revisión humana de evidencia se distingue de la verificación del proveedor. Esta vista no ejecuta cobros ni acredita emisión fiscal.</Alert>
    <Box component="form" onSubmit={apply} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
      <TextField type="date" label="Pedido desde (Lima)" value={filters.from} onChange={event => setFilters({ ...filters, from: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} required />
      <TextField type="date" label="Pedido hasta (Lima)" value={filters.until} onChange={event => setFilters({ ...filters, until: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} required />
      <TextField select label="Estado del registro" value={filters.state} onChange={event => setFilters({ ...filters, state: event.target.value })}>{Object.entries(RECONCILIATION_STATES).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}</TextField>
      <TextField select label="Origen" value={filters.source} onChange={event => setFilters({ ...filters, source: event.target.value })}>{[['ALL', 'App y POS'], ['APP', 'App'], ['POS', 'POS']].map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}</TextField>
      <TextField label="Número de pedido" value={filters.query} onChange={event => setFilters({ ...filters, query: event.target.value })} placeholder="ORD-…" slotProps={{ htmlInput: { maxLength: 40 } }} />
      <Button type="submit" variant="contained" disabled={saving || refundBusy} startIcon={<Icon name="search" />}>Aplicar filtros</Button>
    </Box>
    <Typography variant="body2" color="text.secondary">Filtro aplicado: {applied.from} a {applied.until} (fecha del pedido) · {RECONCILIATION_STATES[applied.state]} · {applied.source === 'ALL' ? 'App y POS' : applied.source}{applied.query ? ` · ${applied.query}` : ''}. Límite: 93 días.</Typography>
    {error && <Alert severity="error">{error}</Alert>}
    {page.items.length > 0 && displayedQuery && (error || loading) && <Typography>Se conserva la consulta anterior: {displayedQuery.from} a {displayedQuery.until} · {RECONCILIATION_STATES[displayedQuery.state]} · {displayedQuery.source === 'ALL' ? 'App y POS' : displayedQuery.source}{displayedQuery.query ? ` · ${displayedQuery.query}` : ''} · página {displayedQuery.page + 1}. Actualiza antes de continuar.</Typography>}
    {loading && <LinearProgress aria-label="Consultando conciliación" />}
    {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
    {restored.error && <Alert severity="error">{restored.error}</Alert>}
    {writeError && <Alert severity="error">{writeError}</Alert>}
    {pending && <Alert severity="warning" action={<Button disabled={saving} onClick={() => send(pending)} startIcon={<Icon name="refresh" />}>Recuperar mismo vínculo</Button>}>Existe un vínculo pendiente de confirmar. Su identidad y contenido se conservan; no registres otro intento en su lugar.</Alert>}
    {!loading && !error && page.items.length === 0 && <Typography>No hay pedidos con estos filtros en la sede seleccionada.</Typography>}
    {page.items.length > 0 && <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}><Table size="small" aria-label="Conciliación de pedidos"><TableHead><TableRow>{['Pedido / origen', 'Importe pedido', 'Pago registrado', 'Estado', 'Prueba', 'Caja', 'Detalle'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{page.items.map(row => <TableRow key={row.orderId}><TableCell>{row.number}<Typography variant="body2">{row.source === 'POS' ? 'POS' : 'App'} · {row.environment === 'SANDBOX' ? 'Prueba' : 'Sin clasificar'}</Typography></TableCell><TableCell>{money(row.expectedPen)}</TableCell><TableCell>{money(row.recordedPen)}</TableCell><TableCell><Chip size="small" color={row.ledgerStatus === 'REVIEW' ? 'warning' : 'default'} label={RECONCILIATION_STATES[row.ledgerStatus]} /></TableCell><TableCell>{PAYMENT_PROOFS[row.proof] || 'Sin registro de prueba'}</TableCell><TableCell>{row.cashCode || 'Sin movimiento vinculado'}</TableCell><TableCell><Button disabled={loading || saving || refundBusy || Boolean(error) || Boolean(proposal)} onClick={() => setSelected(row.orderId)} startIcon={<Icon name="eye" />}>Ver detalle</Button></TableCell></TableRow>)}</TableBody></Table></TableContainer>}
    <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}><Button disabled={loading || saving || refundBusy || applied.page === 0 || Boolean(error)} onClick={() => setApplied(value => ({ ...value, page: value.page - 1 }))}>Anterior</Button><Typography>Página {applied.page + 1} · {page.items.length} pedidos en esta página</Typography><Button disabled={loading || saving || refundBusy || !page.hasNext || Boolean(error)} onClick={() => setApplied(value => ({ ...value, page: value.page + 1 }))}>Siguiente</Button></Stack>
    <Dialog open={Boolean(selected)} onClose={() => !saving && !refundBusy && setSelected('')} fullWidth maxWidth="md" aria-labelledby="reconciliation-detail-title"><DialogTitle id="reconciliation-detail-title">Conciliación · {item?.number || 'Pedido seleccionado'}</DialogTitle><DialogContent dividers><Stack sx={{ gap: 2 }}>
      {detail.loading && <LinearProgress aria-label="Consultando detalle" />}{detail.error && <Alert severity="error" action={<Button onClick={() => setRefresh(value => value + 1)}>Reintentar detalle</Button>}>{detail.error}</Alert>}
      {item && <><Typography>{RECONCILIATION_STATES[item.ledgerStatus]} · {item.environment === 'SANDBOX' ? 'Entorno de prueba' : 'Histórico sin clasificar'}</Typography>
        <Typography>Importe del pedido: {money(item.expectedPen)} · Registro de pago: {money(item.recordedPen)}</Typography>
        <Typography>Prueba: {PAYMENT_PROOFS[item.proof] || 'No registrada'} · Medio: {item.method} · Referencia: {item.referenceMasked || 'Pendiente'}</Typography>
        <Typography>Registro: {time(item.recordedAt)} · Caja: {item.cashCode || 'Sin movimiento vinculado'}</Typography>
        <Typography>Pasarela: {gateway[item.gatewayStatus] || 'Sin confirmación de proveedor'} · Comisión: {money(item.gatewayFeePen)} · Neto informado: {money(item.merchantNetPen)}</Typography>
        <Typography variant="body2" color="text.secondary">Comisión y neto solo se muestran si el proveedor los informó y coinciden con el registro. No demuestran liquidación bancaria.</Typography>
        <Typography>Devuelto acumulado: {money(item.refundedPen)}. La prueba y los egresos se detallan en Devoluciones del pedido.</Typography>
        {detail.value.reviews.map((review, index) => <Alert key={`${review.observedAt}:${index}`} severity="warning">{reviewLabels[review.reason] || reviewLabels.OTHER} · {time(review.observedAt)}{review.refundedPen == null ? '' : ` · ${money(review.refundedPen)}`}</Alert>)}
        {item.canLink && <Stack sx={{ gap: 2, borderTop: 1, borderColor: 'divider', pt: 2 }}>
          <Typography variant="h6">Vincular un movimiento ya registrado</Typography><Typography variant="body2">Comprueba la evidencia: que coincida el importe no demuestra que sea el mismo pago. El vínculo no suma dinero y conserva la declaración original.</Typography>
          {candidates.loading && <LinearProgress aria-label="Consultando movimientos compatibles" />}{candidates.error && <Alert severity="error">{candidates.error}</Alert>}
          {!candidates.loading && !candidates.error && !candidates.rows.length && <Typography>No hay ingresos manuales compatibles sin vincular en un turno de prueba abierto de esta sede.</Typography>}
          <TextField select label="Movimiento manual existente" value={movement} onChange={event => setMovement(event.target.value)} disabled={locked || candidates.loading || Boolean(candidates.error)}><MenuItem value="">Selecciona el movimiento que verificaste</MenuItem>{candidates.rows.map(row => <MenuItem key={row.id} value={row.id}>{row.cashCode} · {time(row.createdAt)} · {money(row.amountPen)} · {row.concept}</MenuItem>)}</TextField>
          <TextField label="Motivo y comprobación del vínculo" value={reason} onChange={event => setReason(event.target.value)} disabled={locked} slotProps={{ htmlInput: { minLength: 5, maxLength: 250 } }} />
          <Button variant="outlined" disabled={locked || !movement || reason.trim().length < 5 || Boolean(candidates.error)} onClick={prepare} startIcon={<Icon name="check-circle" />}>Revisar vínculo sin sumar ingreso</Button>
        </Stack>}
        {item.receiptId && <OrderRefundPanel key={`${token}:${scope.organizationId}:${scope.branchId}:${item.orderId}`} orderId={item.orderId} user={user} token={token} scope={scope} blockedByOtherOperation={saving || Boolean(pending) || Boolean(proposal) || Boolean(restored.error)}
          onBusyChange={setRefundBusy} onRecorded={() => { setRefundBusy(false); setNotice('Devolución registrada. El cobro original se conserva y el pedido mantiene su revisión de entrega e inventario.'); setRefresh(value => value + 1); }}
          onOperationalClosed={() => { setRefundBusy(false); setNotice('Cierre operativo registrado. Consulta el destino de las unidades y las revisiones financieras que continúen pendientes.'); setRefresh(value => value + 1); }} />}
      </>}
    </Stack></DialogContent><DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button disabled={saving || refundBusy} onClick={() => setSelected('')}>Cerrar detalle</Button></DialogActions></Dialog>
    <Dialog open={Boolean(proposal)} onClose={() => !saving && setProposal(null)} fullWidth maxWidth="sm" aria-labelledby="reconciliation-confirm-title"><DialogTitle id="reconciliation-confirm-title">Confirmar vínculo del pago</DialogTitle><DialogContent><Stack sx={{ gap: 2, pt: 1 }}><Typography>Pedido {item?.number || 'seleccionado'} · {candidates.rows.find(row => row.id === proposal?.movementId)?.cashCode || 'Movimiento seleccionado'}</Typography><Typography>Se vinculará el registro al ingreso manual existente. Su importe ya está en caja y no se sumará otra vez.</Typography><Typography>Motivo: {proposal?.reason}</Typography>{writeError && <Alert severity="error">{writeError}</Alert>}</Stack></DialogContent><DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button disabled={saving} onClick={() => setProposal(null)}>Volver</Button><Button variant="contained" disabled={saving} onClick={() => send(pending || proposal)} startIcon={<Icon name="check-circle" />}>{saving ? 'Confirmando…' : pending ? 'Recuperar mismo vínculo' : 'Confirmar vínculo'}</Button></DialogActions></Dialog>
  </Stack>;
}
