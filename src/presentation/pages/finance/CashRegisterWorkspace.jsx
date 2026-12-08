import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import SupplementPosDialog from '../commercial/SupplementPosDialog.jsx';
import { cashCommand, cashCents, cashSignedCents, cashPendingKey, restoreCashCommand, CASH_METHODS } from '../../../domain/model/cashRegister.js';
import { cashRegisterPolicy } from '../../../domain/policy/cashRegisterPolicy.js';
import { formatCurrencyPen } from '../../../shared/utils/formatters.js';

const time = value => value ? new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—';
const titles = { open: 'Abrir caja de prueba', movement: 'Registrar movimiento manual', close: 'Cerrar caja y guardar arqueo', reverse: 'Revertir movimiento manual', assign: 'Asignar pedido pendiente a esta caja' };
export default function CashRegisterWorkspace({ user, token, scope }) {
  const { cashRegister: service, uiPreferences, config } = useApplicationServices();
  const localPermissions = cashRegisterPolicy(user);
  const [capabilities, setCapabilities] = useState(null);
  const permissions = { write: localPermissions.write && capabilities?.canOperate, reverse: localPermissions.reverse && capabilities?.canReverse,
    pos: localPermissions.pos && capabilities?.canOperate, export: localPermissions.export && capabilities?.canExport };
  const [restored] = useState(() => {
    try {
      const key = cashPendingKey(user?.id || user?.accountId, scope, config.apiBaseUrl), raw = uiPreferences.readTabSetting(key);
      return { key, command: raw ? restoreCashCommand(JSON.parse(raw), scope) : null, error: '' };
    } catch { return { key: null, command: null, error: 'No pudimos recuperar las operaciones guardadas de esta caja. Revisa el historial antes de continuar; no se enviará otro intento.' }; }
  });
  const [pending, setPending] = useState(restored.command);
  const restoredRegisterId = restored.command?.registerId;
  const [rows, setRows] = useState([]), [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [detail, setDetail] = useState({ loading: false, value: null, error: '' });
  const [refresh, setRefresh] = useState(0), [proposal, setProposal] = useState(null), [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false), [writeError, setWriteError] = useState(''), [exporting, setExporting] = useState(false);
  const [posOpen, setPosOpen] = useState(false);
  const [opening, setOpening] = useState({ openingPen: '', notes: '' });
  const [movement, setMovement] = useState({ type: 'INGRESO', method: 'EFECTIVO', amountPen: '', concept: '', reference: '' });
  const [closing, setClosing] = useState({ declaredCashPen: '', reason: '' });
  const [reversal, setReversal] = useState(null), [reverseReason, setReverseReason] = useState('');
  const mounted = useRef(true), guard = useRef(false), readGeneration = useRef(0), heading = useRef(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; readGeneration.current++; }; }, []);
  const load = useCallback(async signal => {
    const generation = ++readGeneration.current;
    setLoading(true); setError('');
    try {
      const result = await service.list(scope, token, signal);
      if (!mounted.current || signal?.aborted || generation !== readGeneration.current) return false;
      setRows(result.items); setCapabilities(result.capabilities); setSelected(current => current || restoredRegisterId || result.items.find(item => item.status === 'ABIERTA')?.id || result.items[0]?.id || '');
      setRefresh(value => value + 1); return true;
    } catch (failure) { if (mounted.current && !signal?.aborted && generation === readGeneration.current) setError(failure.message); return false; }
    finally { if (mounted.current && !signal?.aborted && generation === readGeneration.current) setLoading(false); }
  }, [service, token, scope, restoredRegisterId]);
  useEffect(() => { const controller = new AbortController(); load(controller.signal); return () => controller.abort(); }, [load]);
  useEffect(() => {
    setClosing({ declaredCashPen: '', reason: '' }); setReversal(null); setProposal(null);
    setMovement(current => ({ ...current, amountPen: '', concept: '', reference: '' }));
  }, [selected]);
  useEffect(() => {
    if (!selected) { setDetail({ loading: false, value: null, error: '' }); return; }
    const controller = new AbortController();
    setDetail({ loading: true, value: null, error: '' });
    service.detail(selected, scope, token, controller.signal)
      .then(value => { if (!controller.signal.aborted) setDetail({ loading: false, value, error: '' }); })
      .catch(failure => { if (!controller.signal.aborted) setDetail({ loading: false, value: null, error: failure.message }); });
    return () => controller.abort();
  }, [service, selected, scope, token, refresh]);
  const box = detail.value?.register, open = rows.find(item => item.status === 'ABIERTA');
  const locked = loading || saving || Boolean(pending) || Boolean(restored.error) || Boolean(error);
  const writable = permissions.write && box?.status === 'ABIERTA' && box.environment === 'SANDBOX';
  function prepare(kind, values) {
    if (locked) return;
    setWriteError('');
    try {
      if (kind === 'close' && box && (cashCents(values.declaredCashPen) !== cashSignedCents(box.expectedCashPen) || box.environment !== 'SANDBOX') && values.reason.trim().length < 5) throw new Error('Explica la diferencia o revisión del saldo histórico con al menos 5 caracteres.');
      const command = cashCommand(kind, scope, { ...values, registerId: box?.id, expectedRevision: box?.revision }, globalThis.crypto.randomUUID());
      setProposal(command);
    } catch (failure) { setWriteError(failure.message); }
  }
  async function send(command) {
    if (!command || guard.current || !restored.key || !permissions.write) return;
    try { uiPreferences.writeTabSetting(restored.key, JSON.stringify(command)); }
    catch { setWriteError('No se pudo conservar el intento. No se envió la operación. Habilita el almacenamiento de esta pestaña.'); return; }
    guard.current = true; setSaving(true); setPending(command); setWriteError('');
    try {
      const result = await service.execute(command, scope, token);
      if (!mounted.current) return;
      uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setReversal(null);
      setSelected(result.registerId); setNotice('Operación de prueba confirmada. Consulta el detalle actualizado.');
      setMovement(current => ({ ...current, amountPen: '', concept: '', reference: '' })); setClosing({ declaredCashPen: '', reason: '' });
      await load();
    } catch (failure) {
      if (!mounted.current) return;
      if ([400, 409].includes(failure.status) && !failure.uncertain) {
        try { uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); }
        catch { setWriteError('El intento fue rechazado, pero no se pudo limpiar su registro. Conserva y recupera el mismo intento.'); return; }
      }
      setWriteError(failure.message || 'No se confirmó la operación. Recupera el mismo intento.');
      if (failure.status === 409 && !failure.uncertain) await load();
    } finally { guard.current = false; if (mounted.current) setSaving(false); }
  }
  async function exportMovements() {
    if (!selected || exporting) return;
    setExporting(true); setWriteError('');
    try { await service.export(selected, scope, token); }
    catch (failure) { if (mounted.current) setWriteError(failure.message); }
    finally { if (mounted.current) setExporting(false); }
  }
  return <Stack sx={{ gap: 3, minWidth: 0 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between', alignItems: { sm: 'center' } }}>
      <Box><Typography variant="h6">Caja y ventas de mostrador</Typography><Typography variant="body2" color="text.secondary">Entorno de prueba. El efectivo se cuenta separado de los medios electrónicos.</Typography></Box>
      <Stack direction="row" sx={{ gap: 1.5, flexWrap: 'wrap' }}>
        <Button variant="outlined" disabled={loading || saving} onClick={() => load()} startIcon={<Icon name="refresh" />}>Actualizar</Button>
        {permissions.pos && <Button variant="contained" disabled={locked || !open || open.environment !== 'SANDBOX'} onClick={() => setPosOpen(true)} startIcon={<Icon name="credit-card" />}>Venta POS de prueba</Button>}
      </Stack>
    </Stack>
    <Alert severity="info">Crear un pedido reserva stock y queda pendiente de pago. Confirma el pago desde Pedidos y despacho: los nuevos pedidos de prueba comparten un registro de conciliación. Si su ingreso ya existe en caja, selecciónalo al confirmar para no sumarlo de nuevo.</Alert>
    {capabilities && !capabilities.sandboxEnabled && <Alert severity="info">El servidor mantiene deshabilitada la caja de prueba. Solo está disponible la consulta; no se activan cobros reales.</Alert>}
    {capabilities?.sandboxEnabled && !permissions.write && <Alert severity="info">Consulta autorizada. Seleccionar empresa no concede operación de caja ni cambia la sede asignada a tu rol.</Alert>}
    {loading && <LinearProgress aria-label="Consultando cajas" />}
    {error && <Alert severity="error">{error}</Alert>}
    {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
    {restored.error && <Alert severity="error">{restored.error}</Alert>}
    {writeError && <Alert severity="error">{writeError}</Alert>}
    {pending && <Alert severity="warning" action={permissions.write && <Button disabled={saving} onClick={() => send(pending)} startIcon={<Icon name="refresh" />}>Recuperar mismo intento</Button>}>Hay una operación de caja pendiente de confirmar. Se conservan su referencia y contenido; no registres otra en su lugar.</Alert>}
    {!loading && !error && !open && permissions.write && <Box component="form" onSubmit={event => { event.preventDefault(); prepare('open', opening); }}>
      <Typography variant="h6" sx={{ mb: 2 }}>Abrir turno</Typography><Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 2, alignItems: { md: 'flex-start' } }}>
        <TextField label="Efectivo inicial (PEN)" value={opening.openingPen} onChange={event => setOpening({ ...opening, openingPen: event.target.value })} required disabled={locked} slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 13 } }} />
        <TextField label="Observación del turno" value={opening.notes} onChange={event => setOpening({ ...opening, notes: event.target.value })} disabled={locked} slotProps={{ htmlInput: { maxLength: 400 } }} sx={{ flex: 1 }} />
        <Button type="submit" variant="contained" disabled={locked} startIcon={<Icon name="plus" />}>Revisar apertura</Button>
      </Stack>
    </Box>}
    {!loading && !error && rows.length === 0 && <Typography>No hay turnos de caja registrados en esta sede.</Typography>}
    {rows.length > 0 && <Typography variant="body2" color="text.secondary">Hasta 40 turnos, con las cajas abiertas primero. Los saldos históricos conservan su clasificación pendiente.</Typography>}
    {rows.length > 0 && <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}><Table size="small" aria-label="Turnos de caja"><TableHead><TableRow>{['Caja', 'Apertura (Lima)', 'Entorno', 'Saldo registrado', 'Contado', 'Diferencia', 'Estado', 'Detalle'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead>
      <TableBody>{rows.map(row => <TableRow key={row.id} selected={row.id === selected}><TableCell>{row.code}</TableCell><TableCell>{time(row.openedAt)}</TableCell><TableCell>{row.environment === 'SANDBOX' ? 'Prueba' : 'Histórico sin clasificar'}</TableCell><TableCell>{formatCurrencyPen(row.expectedCashPen)}</TableCell><TableCell>{row.declaredCashPen == null ? 'Sin arqueo' : formatCurrencyPen(row.declaredCashPen)}</TableCell><TableCell>{row.variancePen == null ? 'Pendiente' : formatCurrencyPen(row.variancePen)}</TableCell><TableCell><Chip size="small" label={row.status === 'ABIERTA' ? 'Abierta' : 'Cerrada'} /></TableCell><TableCell><Button disabled={saving || Boolean(pending) || Boolean(proposal)} onClick={() => { setSelected(row.id); setRefresh(value => value + 1); heading.current?.focus(); }} startIcon={<Icon name="eye" />}>Ver</Button></TableCell></TableRow>)}</TableBody>
    </Table></TableContainer>}
    {selected && <Stack component="section" sx={{ gap: 2 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', gap: 2 }}><Typography variant="h6" ref={heading} tabIndex={-1}>Movimientos y arqueo{box ? ` · ${box.code}` : ''}</Typography>{permissions.export && <Button disabled={exporting || detail.loading || !box} onClick={exportMovements} startIcon={<Icon name="download" />}>{exporting ? 'Exportando…' : 'Exportar CSV'}</Button>}</Stack>
      {detail.loading && <LinearProgress aria-label="Consultando detalle de caja" />}
      {detail.error && <Alert severity="error" action={<Button onClick={() => setRefresh(value => value + 1)}>Reintentar</Button>}>{detail.error}</Alert>}
      {box?.environment === 'LEGACY_UNCLASSIFIED' && <Alert severity="warning">Saldo histórico sin clasificación verificada por medio. Se conserva su valor original. No admite movimientos nuevos; su cierre requiere explicación de revisión.</Alert>}
      {detail.value?.pendingPosOrders > 0 && <Alert severity="warning">Hay {detail.value.pendingPosOrders} pedidos POS pendientes en este turno. Confirma o cancela los que correspondan desde Pedidos. Cerrar la caja impedirá confirmar su efectivo contra este turno.</Alert>}
      {writable && permissions.reverse && permissions.pos && detail.value?.assignablePosOrders.length > 0 && <Stack sx={{ gap: 2 }}>
        <Typography variant="subtitle1">Pedidos POS pendientes sin turno abierto</Typography>
        <Typography variant="body2" color="text.secondary">Hasta 50 pedidos elegibles de esta sede. Asignarlos a este turno no confirma pago, no cambia el stock y requiere un motivo.</Typography>
        {detail.value.assignablePosOrders.map(order => <Stack key={order.id} direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between' }}>
          <Typography>{order.number} · {formatCurrencyPen(order.totalPen)} · Reserva hasta {time(order.expiresAt)}</Typography>
          <Button disabled={locked} onClick={() => { setReversal({ ...order, kind: 'assign' }); setReverseReason(''); }} startIcon={<Icon name="plus" />}>Asignar a este turno</Button>
        </Stack>)}
      </Stack>}
      {detail.value && <>
        <TableContainer><Table size="small" aria-label="Totales declarados por medio"><TableHead><TableRow><TableCell>Medio</TableCell><TableCell>Ingresos</TableCell><TableCell>Egresos</TableCell><TableCell>Neto de movimientos</TableCell></TableRow></TableHead><TableBody>{detail.value.totals.map(total => <TableRow key={total.method}><TableCell>{total.method}</TableCell><TableCell>{formatCurrencyPen(total.incomePen)}</TableCell><TableCell>{formatCurrencyPen(total.expensePen)}</TableCell><TableCell>{formatCurrencyPen(total.netPen)}</TableCell></TableRow>)}</TableBody></Table></TableContainer>
        <Typography variant="body2">Fondo inicial: {formatCurrencyPen(box.openingPen)} · {box.environment === 'SANDBOX' ? 'Efectivo esperado' : 'Saldo histórico sin clasificar'}: {formatCurrencyPen(box.expectedCashPen)}. El fondo inicial no es una venta.</Typography>
        {writable && <Box component="form" onSubmit={event => { event.preventDefault(); prepare('movement', movement); }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Usa movimientos manuales para operaciones independientes. Los pagos de app y POS se confirman desde Pedidos; no los anotes otra vez aquí.</Typography>
          <Typography variant="subtitle1" sx={{ mb: 2 }}>Movimiento manual</Typography><Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Es una declaración de caja. No confirma pedidos ni verifica Yape, tarjetas o transferencias.</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <TextField select label="Tipo" value={movement.type} onChange={event => setMovement({ ...movement, type: event.target.value })} disabled={locked}>{['INGRESO', 'EGRESO'].map(type => <MenuItem key={type} value={type}>{type === 'INGRESO' ? 'Ingreso' : 'Egreso'}</MenuItem>)}</TextField>
            <TextField select label="Medio" value={movement.method} onChange={event => setMovement({ ...movement, method: event.target.value })} disabled={locked}>{CASH_METHODS.map(method => <MenuItem key={method} value={method}>{method}</MenuItem>)}</TextField>
            <TextField label="Importe (PEN)" value={movement.amountPen} onChange={event => setMovement({ ...movement, amountPen: event.target.value })} required disabled={locked} slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 13 } }} />
            <TextField label="Referencia" value={movement.reference} onChange={event => setMovement({ ...movement, reference: event.target.value })} disabled={locked} slotProps={{ htmlInput: { maxLength: 120 } }} />
            <TextField label="Concepto" value={movement.concept} onChange={event => setMovement({ ...movement, concept: event.target.value })} required disabled={locked} slotProps={{ htmlInput: { minLength: 5, maxLength: 250 } }} sx={{ gridColumn: { sm: '1 / -1' } }} />
          </Box><Button type="submit" variant="outlined" disabled={locked} sx={{ mt: 2 }} startIcon={<Icon name="plus" />}>Revisar movimiento</Button>
        </Box>}
        {permissions.write && box.status === 'ABIERTA' && <Box component="form" onSubmit={event => { event.preventDefault(); prepare('close', closing); }} sx={{ borderTop: 1, borderColor: 'divider', pt: 3 }}>
          <Typography variant="subtitle1" sx={{ mb: 2 }}>Arqueo de efectivo</Typography><Stack sx={{ gap: 2 }}>
            <TextField label="Efectivo contado (PEN)" value={closing.declaredCashPen} onChange={event => setClosing({ ...closing, declaredCashPen: event.target.value })} required disabled={locked} slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 13 } }} helperText="Cuenta el efectivo disponible. No se rellena con el saldo del sistema." />
            <TextField label="Motivo de diferencia o revisión" value={closing.reason} onChange={event => setClosing({ ...closing, reason: event.target.value })} disabled={locked} slotProps={{ htmlInput: { maxLength: 300 } }} helperText="Obligatorio si existe diferencia o si revisas un saldo histórico." />
            <Button type="submit" variant="outlined" disabled={locked} startIcon={<Icon name="check-circle" />}>Revisar cierre</Button>
          </Stack>
        </Box>}
        {box.status === 'CERRADA' && <Typography>Cierre: {time(box.closedAt)} · Motivo: {box.varianceReason || 'Sin diferencia declarada'}</Typography>}
        {detail.value.hasMore && <Alert severity="info">Se muestran los 200 movimientos más recientes. Los totales incluyen todos; exporta el turno para consultar el detalle completo hasta 5000 filas.</Alert>}
        {detail.value.movements.length === 0 ? <Typography>Este turno todavía no tiene movimientos.</Typography> : <TableContainer><Table size="small" aria-label="Movimientos de caja"><TableHead><TableRow>{['Fecha (Lima)', 'Tipo / medio', 'Origen', 'Concepto / referencia', 'Importe', 'Estado', 'Corrección'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{detail.value.movements.map(row => <TableRow key={row.id}><TableCell>{time(row.createdAt)}</TableCell><TableCell>{row.type} · {row.method}</TableCell><TableCell>{row.source === 'POS_SANDBOX' ? 'Venta POS de prueba' : row.source === 'APP_ORDER_SANDBOX' ? 'Pago app de prueba' : row.source === 'ORDER_REFUND_SANDBOX' ? 'Devolución de prueba' : row.source === 'CAJA_REVERSO' ? 'Contraasiento' : row.source === 'CAJA_MANUAL' ? 'Declaración manual' : row.source}</TableCell><TableCell>{row.concept}<Typography variant="body2">{row.reference}</Typography></TableCell><TableCell>{formatCurrencyPen(row.amountPen)}</TableCell><TableCell>{row.refundLinked ? 'Vinculado a devolución' : row.paymentLinked ? 'Vinculado a pago' : row.reversed ? 'Revertido' : row.reversesId ? 'Contraasiento' : 'Registrado'}</TableCell><TableCell>{permissions.reverse && writable && row.source === 'CAJA_MANUAL' && !row.paymentLinked && !row.refundLinked && !row.reversed && !row.reversesId && <Button disabled={locked} onClick={() => { setReversal(row); setReverseReason(''); }} startIcon={<Icon name="refresh" />}>Revertir</Button>}</TableCell></TableRow>)}</TableBody></Table></TableContainer>}
      </>}
    </Stack>}
    <Dialog open={Boolean(reversal)} onClose={() => !saving && setReversal(null)} fullWidth maxWidth="sm" aria-labelledby="reverse-cash-title">
      <DialogTitle id="reverse-cash-title">{reversal?.kind === 'assign' ? 'Asignar pedido a este turno' : 'Corregir movimiento manual'}</DialogTitle>
      <DialogContent><Stack sx={{ gap: 2, pt: 1 }}>
        <Typography>{reversal?.kind === 'assign' ? `Pedido ${reversal.number}. Se vinculará a la caja seleccionada, sin confirmar pago ni modificar su reserva de stock.` : 'Se conservará el movimiento original y se registrará otro de sentido contrario. Esto no devuelve dinero de un pedido.'}</Typography>
        <TextField autoFocus label={reversal?.kind === 'assign' ? 'Motivo de asignación' : 'Motivo de corrección'} value={reverseReason} onChange={event => setReverseReason(event.target.value)} required slotProps={{ htmlInput: { minLength: 5, maxLength: 250 } }} />
      </Stack></DialogContent>
      <DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button onClick={() => setReversal(null)}>Volver</Button><Button disabled={locked || reverseReason.trim().length < 5} startIcon={<Icon name="check-circle" />} onClick={() => {
        if (reversal.kind === 'assign') prepare('assign', { orderId: reversal.id, reason: reverseReason });
        else prepare('reverse', { movementId: reversal.id, reason: reverseReason });
        setReversal(null);
      }}>Revisar operación</Button></DialogActions>
    </Dialog>
    <Dialog open={Boolean(proposal)} onClose={() => !saving && setProposal(null)} fullWidth maxWidth="sm" aria-labelledby="cash-confirm-title"><DialogTitle id="cash-confirm-title">{titles[proposal?.kind] || 'Confirmar operación'}</DialogTitle><DialogContent><Stack sx={{ gap: 2, pt: 1 }}>
      <Typography>Entorno de prueba · {proposal?.registerId ? box?.code || 'Caja seleccionada' : 'Nuevo turno de la sede'}</Typography>
      {proposal?.kind === 'open' && <Typography>Efectivo inicial: {formatCurrencyPen(proposal.payload.openingPen)}</Typography>}
      {proposal?.kind === 'movement' && <Typography>{proposal.payload.type} · {proposal.payload.method} · {formatCurrencyPen(proposal.payload.amountPen)} · {proposal.payload.concept}</Typography>}
      {proposal?.kind === 'assign' && <Typography>Pedido {detail.value?.assignablePosOrders.find(order => order.id === proposal.orderId)?.number || 'seleccionado'}: solo se cambia su vínculo de caja. Después debe confirmarse el efectivo en Pedidos.</Typography>}
      {proposal?.kind === 'close' && <><Typography>Contado: {formatCurrencyPen(proposal.payload.declaredCashPen)} · Esperado: {formatCurrencyPen(box?.expectedCashPen)}</Typography><Typography>Diferencia: {box ? formatCurrencyPen((cashCents(proposal.payload.declaredCashPen) - cashSignedCents(box.expectedCashPen)) / 100) : 'Consulta la caja'}</Typography>{detail.value?.pendingPosOrders > 0 && <Alert severity="warning">Quedan pedidos POS pendientes. Tras cerrar, no podrán confirmar efectivo contra este turno.</Alert>}</>}
      {proposal?.payload.reason && <Typography>Motivo: {proposal.payload.reason}</Typography>}
      <Typography variant="body2" color="text.secondary">La operación conservará auditoría. No se envían cobros a ningún proveedor ni se emite un comprobante fiscal.</Typography>
      {writeError && <Alert severity="error">{writeError}</Alert>}
    </Stack></DialogContent><DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button disabled={saving} onClick={() => setProposal(null)}>Volver</Button><Button variant="contained" disabled={saving} onClick={() => send(pending || proposal)} startIcon={<Icon name="check-circle" />}>{saving ? 'Confirmando…' : pending ? 'Recuperar mismo intento' : 'Confirmar'}</Button></DialogActions></Dialog>
    {permissions.pos && <SupplementPosDialog open={posOpen} onClose={() => setPosOpen(false)} scope={scope} onCreated={order => { setPosOpen(false); setNotice(`Pedido ${order.orderNumber || ''} creado, pendiente de confirmar efectivo en Pedidos y despacho. Aún no ingresó dinero en caja.`); load(); }} />}
  </Stack>;
}
