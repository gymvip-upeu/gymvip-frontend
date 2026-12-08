import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { cashCents } from '../../../domain/model/cashRegister.js';
import { formatCurrencyPen } from '../../../shared/utils/formatters.js';

const time = value => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
export default function OrderPaymentApprovalForm({ order, scope, token, onApproved, onBusyChange }) {
  const { orderReconciliation, supplementOrder } = useApplicationServices();
  const [amount, setAmount] = useState(''), [notes, setNotes] = useState(''), [movement, setMovement] = useState('');
  const [candidates, setCandidates] = useState({ loading: order.paymentEnvironment === 'SANDBOX', rows: [], error: '' }), [reload, setReload] = useState(0);
  const [proposal, setProposal] = useState(null), [pending, setPending] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const mounted = useRef(true), guard = useRef(false);
  const sandbox = order.paymentEnvironment === 'SANDBOX', cash = order.paymentMethod === 'EFECTIVO_MOSTRADOR';
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (!sandbox) return;
    const controller = new AbortController(); setCandidates({ loading: true, rows: [], error: '' });
    orderReconciliation.candidates(order.id, scope, token, controller.signal)
      .then(rows => { if (!controller.signal.aborted) setCandidates({ loading: false, rows, error: '' }); })
      .catch(failure => { if (!controller.signal.aborted) setCandidates({ loading: false, rows: [], error: failure.message }); });
    return () => controller.abort();
  }, [orderReconciliation, order.id, scope.organizationId, scope.branchId, token, sandbox, reload]);
  function prepare(event) {
    event.preventDefault();
    if (guard.current || pending) return;
    setError('');
    try {
      if (cashCents(amount, false) !== cashCents(order.totalPen, false)) throw new Error('Indica el importe exacto aplicado al pedido. El vuelto no es otro ingreso.');
      setProposal(Object.freeze({ verifiedAmountPen: cashCents(amount, false) / 100, notes: notes.trim(), existingCashMovementId: sandbox && movement ? movement : null }));
    } catch (failure) { setError(failure.message); }
  }
  async function confirm() {
    const payload = pending || proposal;
    if (!payload || guard.current) return;
    guard.current = true; setBusy(true); setPending(payload); setError(''); onBusyChange?.(true);
    try {
      const result = await supplementOrder.approveOrderPaymentApi(order.id, payload, token, scope);
      if (!mounted.current) return;
      setPending(null); setProposal(null); onApproved(result);
    } catch (failure) {
      if (!mounted.current) return;
      if ([400, 409].includes(failure.status) && !failure.uncertain) { setPending(null); setProposal(null); setReload(value => value + 1); }
      setError(failure.message || 'No se pudo confirmar el pago. Consulta el pedido antes de repetirlo.');
    } finally { guard.current = false; if (mounted.current) { setBusy(false); onBusyChange?.(false); } }
  }
  const locked = busy || Boolean(pending);
  return <Stack component="form" onSubmit={prepare} sx={{ gap: 2, py: 2 }}>
    <Typography variant="h6">{cash ? 'Confirmar efectivo del pedido' : 'Revisar evidencia del pago'}</Typography>
    <Alert severity="info">{sandbox ? cash ? 'Se registrará un solo pago. Si el ingreso ya fue anotado manualmente, selecciónalo para no sumar efectivo otra vez. Se requiere turno de prueba abierto.' : 'La revisión de evidencia se conserva como prueba humana. No se simula confirmación del proveedor ni ingreso de efectivo.' : 'Este pedido histórico no está clasificado como SANDBOX. No se reconstruirá automáticamente su registro financiero.'}</Alert>
    {error && <Alert severity="error">{error}</Alert>}
    {candidates.loading && <LinearProgress aria-label="Consultando movimientos ya registrados" />}
    {candidates.error && <Alert severity="error" action={<Button disabled={locked} onClick={() => setReload(value => value + 1)}>Reintentar</Button>}>{candidates.error}</Alert>}
    <TextField label="Importe verificado aplicado al pedido (PEN)" value={amount} onChange={event => setAmount(event.target.value)} disabled={locked} required helperText={`Total: ${formatCurrencyPen(order.totalPen)}. Verifica el dinero o la evidencia antes de confirmar.`} slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 13 } }} />
    {sandbox && <TextField select label="¿El ingreso ya está registrado manualmente?" value={movement} onChange={event => setMovement(event.target.value)} disabled={locked || candidates.loading || Boolean(candidates.error)}>
      <MenuItem value="">{cash ? 'No: registrar un ingreso nuevo al confirmar' : 'No: solo registrar el pago, sin movimiento de caja'}</MenuItem>
      {candidates.rows.map(row => <MenuItem key={row.id} value={row.id}>{row.cashCode} · {time(row.createdAt)} · {formatCurrencyPen(row.amountPen)} · {row.concept}</MenuItem>)}
    </TextField>}
    <TextField label="Notas de la revisión" value={notes} onChange={event => setNotes(event.target.value)} disabled={locked} slotProps={{ htmlInput: { maxLength: 500 } }} />
    {pending ? <Button type="button" variant="outlined" disabled={busy} onClick={confirm} startIcon={<Icon name="refresh" />}>Recuperar la misma confirmación</Button>
      : <Button type="submit" variant="contained" disabled={busy || candidates.loading || Boolean(candidates.error)} startIcon={<Icon name="check-circle" />}>Revisar confirmación</Button>}
    <Dialog open={Boolean(proposal)} onClose={() => !busy && setProposal(null)} fullWidth maxWidth="sm" aria-labelledby="order-payment-confirm-title"><DialogTitle id="order-payment-confirm-title">Confirmar pago · {order.orderNumber}</DialogTitle><DialogContent><Stack sx={{ gap: 2, pt: 1 }}>
      <Typography>Importe aplicado: {formatCurrencyPen(proposal?.verifiedAmountPen)}</Typography>
      <Typography>{proposal?.existingCashMovementId ? 'Se vinculará el movimiento manual seleccionado. Su importe ya se encuentra registrado y no se sumará otra vez.' : cash && sandbox ? 'Se registrará un ingreso de efectivo en el turno de prueba de la sede. No confirmes si ya anotaste ese dinero manualmente.' : 'Se conserva la prueba de revisión sin simular un cobro de proveedor.'}</Typography>
      <Typography variant="body2" color="text.secondary">No se envía ningún cargo externo. Una respuesta perdida debe recuperarse sobre este mismo pedido, sin crear otra compra.</Typography>
      {error && <Alert severity="error">{error}</Alert>}
    </Stack></DialogContent><DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button disabled={busy} onClick={() => setProposal(null)}>Volver</Button><Button variant="contained" disabled={busy} onClick={confirm} startIcon={<Icon name="check-circle" />}>{busy ? 'Confirmando…' : pending ? 'Recuperar misma confirmación' : 'Confirmar pago'}</Button></DialogActions></Dialog>
  </Stack>;
}
