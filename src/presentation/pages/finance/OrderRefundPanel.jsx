import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, LinearProgress, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { refundCommand, restoreRefundCommand, refundStorageKey, FINANCE_METHODS } from '../../../domain/model/orderFinance.js';
import { cashCents } from '../../../domain/model/cashRegister.js';
import { formatCurrencyPen } from '../../../shared/utils/formatters.js';
import OrderReturnClosurePanel from './OrderReturnClosurePanel.jsx';

const time = value => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
export default function OrderRefundPanel({ orderId, user, token, scope, onBusyChange, onRecorded, onOperationalClosed, blockedByOtherOperation = false }) {
  const { orderFinance: service, uiPreferences, config } = useApplicationServices();
  const [detail, setDetail] = useState({ loading: true, value: null, error: '' }), [refresh, setRefresh] = useState(0);
  const [fields, setFields] = useState({ amountPen: '', reason: '', reference: '', existingMovementId: '', disbursementConfirmed: false });
  const [candidates, setCandidates] = useState({ loading: false, rows: [], ready: false, error: '' });
  const [proposal, setProposal] = useState(null), [saving, setSaving] = useState(false), [error, setError] = useState('');
  const [closureBusy, setClosureBusy] = useState(false);
  const [restored] = useState(() => {
    try {
      const key = refundStorageKey(user?.id || user?.accountId, scope, config.apiBaseUrl, orderId), raw = uiPreferences.readTabSetting(key);
      const command = raw ? restoreRefundCommand(JSON.parse(raw), scope, orderId) : null;
      return { key, command, error: '' };
    } catch { return { key: null, command: null, error: 'No pudimos recuperar el intento de devolución. Consulta el historial antes de registrar otro egreso.' }; }
  });
  const [pending, setPending] = useState(restored.command), mounted = useRef(true), guard = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController(); setDetail({ loading: true, value: null, error: '' });
    service.refundDetail(orderId, scope, token, controller.signal).then(value => { if (!controller.signal.aborted) setDetail({ loading: false, value, error: '' }); })
      .catch(failure => { if (!controller.signal.aborted) setDetail({ loading: false, value: null, error: failure.message }); });
    return () => controller.abort();
  }, [service, orderId, scope, token, refresh]);
  useEffect(() => {
    setCandidates({ loading: false, rows: [], ready: false, error: '' }); setFields(value => value.existingMovementId ? { ...value, existingMovementId: '' } : value);
    if (!detail.value?.canRecord) return;
    try { if (cashCents(fields.amountPen, false) > cashCents(detail.value.remainingPen)) return; } catch { return; }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      if (controller.signal.aborted) return;
      setCandidates({ loading: true, rows: [], ready: false, error: '' });
      service.refundCandidates(orderId, fields.amountPen, scope, token, controller.signal).then(rows => { if (!controller.signal.aborted) setCandidates({ loading: false, rows, ready: true, error: '' }); })
        .catch(failure => { if (!controller.signal.aborted) setCandidates({ loading: false, rows: [], ready: false, error: failure.message }); });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [service, orderId, detail.value?.canRecord, detail.value?.remainingPen, fields.amountPen, scope, token, refresh]);
  const locked = saving || closureBusy || blockedByOtherOperation || Boolean(pending) || Boolean(restored.error);
  function prepare(event) {
    event.preventDefault(); if (locked || !detail.value?.canRecord || !candidates.ready) return;
    setError('');
    try { setProposal(refundCommand(scope, detail.value, fields, globalThis.crypto.randomUUID())); }
    catch (failure) { setError(failure.message); }
  }
  async function confirm(command) {
    if (!command || guard.current || !restored.key || blockedByOtherOperation || closureBusy) return;
    try { uiPreferences.writeTabSetting(restored.key, JSON.stringify(command)); }
    catch { setError('No se pudo conservar el intento. No se envió la devolución.'); return; }
    guard.current = true; setSaving(true); setPending(command); setError(''); onBusyChange?.(true);
    try {
      await service.recordRefund(command, scope, token);
      if (!mounted.current) return;
      uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setFields({ amountPen: '', reason: '', reference: '', existingMovementId: '', disbursementConfirmed: false });
      onBusyChange?.(false); setRefresh(value => value + 1); onRecorded?.();
    } catch (failure) {
      if (!mounted.current) return;
      if ([400, 409].includes(failure.status) && !failure.uncertain) {
        try { uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setRefresh(value => value + 1); }
        catch { setError('No se pudo limpiar el intento rechazado. Consérvalo para recuperar su estado.'); return; }
      }
      setError(failure.message || 'Consulta el historial y recupera el mismo intento de devolución.');
    } finally { guard.current = false; if (mounted.current) { setSaving(false); onBusyChange?.(false); } }
  }
  return <Stack component="section" sx={{ gap: 2, borderTop: 1, borderColor: 'divider', pt: 3 }}>
    <Stack direction="row" sx={{ gap: 2, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}><Typography variant="h6">Devoluciones del pedido</Typography><Button disabled={saving || closureBusy || detail.loading} onClick={() => setRefresh(value => value + 1)} startIcon={<Icon name="refresh" />}>Actualizar devoluciones</Button></Stack>
    {detail.loading && <LinearProgress aria-label="Consultando devoluciones" />}{detail.error && <Alert severity="error">{detail.error} La conciliación del pedido sigue disponible.</Alert>}
    {restored.error && <Alert severity="error">{restored.error}</Alert>}{error && <Alert severity="error">{error}</Alert>}
    {pending && <Alert severity="warning" action={<Button disabled={saving || closureBusy || blockedByOtherOperation} onClick={() => confirm(pending)} startIcon={<Icon name="refresh" />}>Recuperar devolución</Button>}>Hay un intento pendiente. Conserva su importe y motivo; no registres otro egreso en su lugar.</Alert>}
    {blockedByOtherOperation && <Alert severity="info">Resuelve primero el vínculo de conciliación pendiente antes de registrar una devolución.</Alert>}
    {detail.value && <><Typography>Cobrado: {formatCurrencyPen(detail.value.paidPen)} · Devuelto registrado: {formatCurrencyPen(detail.value.refundedPen)} · Disponible: {formatCurrencyPen(detail.value.remainingPen)}</Typography>
      <Typography variant="body2" color="text.secondary">Se conserva el cobro original. Una devolución retiene el pedido para revisar entrega e inventario; no repone stock ni emite nota de crédito fiscal automáticamente.</Typography>
      {detail.value.items.length > 0 ? <TableContainer><Table size="small" aria-label="Historial de devoluciones"><TableHead><TableRow>{['Registro / fecha', 'Prueba', 'Importe', 'Referencia / caja', 'Motivo'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{detail.value.items.map(row => <TableRow key={row.id}><TableCell>{row.code}<Typography variant="body2">{time(row.recordedAt)}</Typography></TableCell><TableCell>{row.proof === 'PROVIDER_OBSERVED' ? 'Observada por proveedor' : 'Declarada por personal'}</TableCell><TableCell>{formatCurrencyPen(row.amountPen)}</TableCell><TableCell>{row.referenceMasked}<Typography variant="body2">{row.cashCode || 'Sin egreso de caja vinculado'}</Typography></TableCell><TableCell sx={{ overflowWrap: 'anywhere', maxWidth: 280 }}>{row.reason}</TableCell></TableRow>)}</TableBody></Table></TableContainer> : <Typography>No hay devoluciones con detalle registrado. Los importes históricos sin desglose no se reconstruyen automáticamente.</Typography>}
      {detail.value.hasMore && <Alert severity="info">Se muestran los 100 registros más recientes. El reporte por período incluye todos sus importes.</Alert>}
      {detail.value.blockedReason && <Alert severity="info">{detail.value.blockedReason}</Alert>}
      {detail.value.canRecord && <Stack component="form" onSubmit={prepare} sx={{ gap: 2 }}>
        <Typography variant="subtitle1">Registrar devolución manual de prueba · {FINANCE_METHODS[detail.value.method]}</Typography>
        <Alert severity="info">Registra únicamente dinero ya entregado en esta prueba. Si el egreso ya está anotado, selecciónalo para no descontarlo otra vez. Este formulario no envía un reembolso al proveedor.</Alert>
        <TextField label="Importe devuelto (PEN)" value={fields.amountPen} onChange={event => setFields({ ...fields, amountPen: event.target.value })} required disabled={locked} slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 13 } }} />
        {candidates.loading && <LinearProgress aria-label="Consultando egresos compatibles" />}{candidates.error && <Alert severity="error">{candidates.error}</Alert>}
        <TextField select label="Egreso manual ya registrado" value={fields.existingMovementId} onChange={event => setFields({ ...fields, existingMovementId: event.target.value })} disabled={locked || !candidates.ready} helperText="Comprueba su evidencia: coincidir en importe no demuestra que sea la misma devolución."><MenuItem value="">{detail.value.method === 'EFECTIVO' ? 'No existe: registrar un egreso nuevo al confirmar' : 'No existe: solo registrar devolución, sin afectar efectivo'}</MenuItem>{candidates.rows.map(row => <MenuItem key={row.id} value={row.id}>{row.cashCode} · {time(row.createdAt)} · {formatCurrencyPen(row.amountPen)} · {row.concept}</MenuItem>)}</TextField>
        <TextField label="Referencia de la devolución" helperText="Usa la operación de devolución, no el número del cobro original." value={fields.reference} onChange={event => setFields({ ...fields, reference: event.target.value })} required={detail.value.method !== 'EFECTIVO'} disabled={locked} slotProps={{ htmlInput: { maxLength: 100 } }} />
        <TextField label="Motivo y comprobación de la devolución" value={fields.reason} onChange={event => setFields({ ...fields, reason: event.target.value })} required multiline minRows={2} disabled={locked} slotProps={{ htmlInput: { minLength: 8, maxLength: 500 } }} />
        <FormControlLabel control={<Checkbox checked={fields.disbursementConfirmed} onChange={event => setFields({ ...fields, disbursementConfirmed: event.target.checked })} disabled={locked} />} label="Confirmo que esta devolución de prueba ya fue entregada y comprobada" />
        <Button type="submit" variant="outlined" disabled={locked || !candidates.ready || !fields.disbursementConfirmed} startIcon={<Icon name="credit-card" />}>Revisar devolución</Button>
      </Stack>}
    </>}
    {detail.value && Number(detail.value.refundedPen) > 0 && <OrderReturnClosurePanel orderId={orderId} user={user} token={token} scope={scope}
      blockedByOtherOperation={blockedByOtherOperation || saving || Boolean(pending) || Boolean(proposal) || Boolean(restored.error)}
      onBusyChange={busy => { setClosureBusy(busy); onBusyChange?.(busy); }}
      onClosed={() => { setClosureBusy(false); onBusyChange?.(false); setRefresh(value => value + 1); onOperationalClosed?.(); }} />}
    <Dialog open={Boolean(proposal)} onClose={() => !saving && setProposal(null)} fullWidth maxWidth="sm" aria-labelledby="refund-confirm-title"><DialogTitle id="refund-confirm-title">Confirmar devolución de prueba</DialogTitle><DialogContent><Stack sx={{ gap: 2, pt: 1 }}>
      <Typography>Pedido {detail.value?.number} · {formatCurrencyPen(proposal?.amountPen)}</Typography><Typography>{proposal?.existingMovementId ? 'Se vinculará el egreso existente y no se descontará dinero otra vez.' : detail.value?.method === 'EFECTIVO' ? 'Se registrará un egreso en el turno de prueba abierto de la sede.' : 'Se registrará la devolución manual sin modificar el saldo de efectivo.'}</Typography><Typography>Motivo: {proposal?.reason}</Typography><Typography variant="body2">El cobro original se conserva. La entrega queda retenida para revisión y el stock no se repone automáticamente.</Typography>{error && <Alert severity="error">{error}</Alert>}
    </Stack></DialogContent><DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button disabled={saving} onClick={() => setProposal(null)}>Volver</Button><Button variant="contained" disabled={saving} onClick={() => confirm(pending || proposal)} startIcon={<Icon name="check-circle" />}>{saving ? 'Registrando…' : pending ? 'Recuperar mismo intento' : 'Registrar devolución'}</Button></DialogActions></Dialog>
  </Stack>;
}
