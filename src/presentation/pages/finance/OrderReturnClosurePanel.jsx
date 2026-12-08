import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, LinearProgress, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { RETURN_MODES, RETURN_DISPOSITIONS, returnCommand, restoreReturnCommand, returnStorageKey } from '../../../domain/model/orderReturn.js';
import { formatCurrencyPen } from '../../../shared/utils/formatters.js';

const time = value => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
const empty = () => ({ mode: '', reason: '', receivingReference: '', inspected: false });
const explanations = {
  CANCEL_UNDELIVERED: 'Cancela la entrega totalmente reembolsada e invalida su ticket. Clasifica todas las unidades reservadas: solo las vendibles vuelven al stock disponible.',
  CONTINUE_ADJUSTMENT: 'Ajuste comercial parcial sin cancelar productos. No repone stock. Retira el ticket anterior: el personal deberá preparar y emitir uno nuevo para entregar todos los productos.',
  RECEIVE_RETURN: 'Declara las unidades efectivamente recibidas. Cuarentena y Baja conservan el detalle sin sumar existencias vendibles.',
  NO_PHYSICAL_RETURN: 'Compensación sin recibir productos. No modifica stock ni borra la entrega realizada.',
};
export default function OrderReturnClosurePanel({ orderId, user, token, scope, blockedByOtherOperation = false, onBusyChange, onClosed }) {
  const { orderReturn: service, uiPreferences, config } = useApplicationServices();
  const [detail, setDetail] = useState({ loading: true, value: null, error: '' }), [refresh, setRefresh] = useState(0);
  const [fields, setFields] = useState(empty), [quantities, setQuantities] = useState({}), [proposal, setProposal] = useState(null), [saving, setSaving] = useState(false), [error, setError] = useState('');
  const [restored] = useState(() => {
    try { const key = returnStorageKey(user?.id || user?.accountId, scope, config.apiBaseUrl, orderId), raw = uiPreferences.readTabSetting(key); return { key, command: raw ? restoreReturnCommand(JSON.parse(raw), scope, orderId) : null, error: '' }; }
    catch { return { key: null, command: null, error: 'No pudimos recuperar el cierre guardado. Consulta el historial antes de reponer unidades.' }; }
  });
  const [pending, setPending] = useState(restored.command), mounted = useRef(true), guard = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController(); setDetail({ loading: true, value: null, error: '' });
    service.detail(orderId, scope, token, controller.signal).then(value => { if (!controller.signal.aborted) setDetail({ loading: false, value, error: '' }); })
      .catch(failure => { if (!controller.signal.aborted) setDetail({ loading: false, value: null, error: failure.message }); });
    return () => controller.abort();
  }, [service, orderId, scope, token, refresh]);
  const value = detail.value, locked = saving || blockedByOtherOperation || Boolean(pending) || Boolean(restored.error);
  const physical = fields.mode === 'RECEIVE_RETURN' || fields.mode === 'CANCEL_UNDELIVERED' && !value?.stockReleased;
  function prepare(event) {
    event.preventDefault(); if (locked || !value) return; setError('');
    try {
      const lines = physical ? value.items.flatMap(item => Object.keys(RETURN_DISPOSITIONS).filter(disposition => Number(quantities[item.id]?.[disposition] || 0) > 0)
        .map(disposition => ({ itemId: item.id, disposition, quantity: quantities[item.id][disposition] }))) : [];
      setProposal(returnCommand(scope, value, { ...fields, lines }, globalThis.crypto.randomUUID()));
    } catch (failure) { setError(failure.message); }
  }
  async function confirm(command) {
    if (!command || guard.current || !restored.key || blockedByOtherOperation) return;
    try { uiPreferences.writeTabSetting(restored.key, JSON.stringify(command)); }
    catch { setError('No se pudo conservar el intento. No se envió el cierre.'); return; }
    guard.current = true; setSaving(true); setPending(command); setError(''); onBusyChange?.(true);
    try {
      await service.close(command, scope, token); if (!mounted.current) return;
      uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setFields(empty()); setQuantities({}); onBusyChange?.(false); setRefresh(number => number + 1); onClosed?.();
    } catch (failure) {
      if (!mounted.current) return;
      if ([400, 409].includes(failure.status) && !failure.uncertain) {
        try { uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setRefresh(number => number + 1); }
        catch { setError('No se pudo limpiar el intento rechazado. Consérvalo para recuperar su estado.'); return; }
      }
      setError(failure.message || 'Consulta el historial y recupera el mismo cierre antes de modificar inventario.');
    } finally { guard.current = false; if (mounted.current) { setSaving(false); onBusyChange?.(false); } }
  }
  return <Stack component="section" sx={{ gap: 2, pt: 3, borderTop: 1, borderColor: 'divider' }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between' }}><Typography variant="h6">Entrega e inventario de la devolución</Typography><Button disabled={saving || detail.loading || Boolean(proposal)} onClick={() => setRefresh(number => number + 1)} startIcon={<Icon name="refresh" />}>Actualizar cierre</Button></Stack>
    <Typography variant="body2">Devolver dinero no confirma que regresaron productos. El cierre conserva la entrega y decide expresamente qué unidades vuelven a ser vendibles.</Typography>
    {detail.loading && <LinearProgress aria-label="Consultando cierre operativo" />}{detail.error && <Alert severity="error">{detail.error} El historial financiero sigue disponible.</Alert>}{restored.error && <Alert severity="error">{restored.error}</Alert>}{error && <Alert severity="error">{error}</Alert>}
    {pending && <Alert severity="warning" action={<Button disabled={saving || blockedByOtherOperation} onClick={() => confirm(pending)} startIcon={<Icon name="refresh" />}>Recuperar mismo cierre</Button>}>Hay un cierre pendiente. Conserva su decisión y unidades; no registres otra recepción en su lugar.</Alert>}
    {blockedByOtherOperation && <Alert severity="info">Resuelve primero la confirmación financiera pendiente antes de modificar inventario.</Alert>}
    {value && <>
      <Typography>{value.delivered ? 'La entrega original ya fue realizada.' : 'El pedido todavía no fue entregado.'} {value.currentClosure ? 'Hay un cierre registrado para el importe devuelto actual.' : 'Falta decidir el cierre operativo de esta devolución.'}</Typography>
      {value.financialHold && <Alert severity="info">El pedido conserva una retención financiera. Solo se libera la propia de devoluciones manuales conocidas sin revisión independiente; disputas y conciliación del proveedor conservan su resolución.</Alert>}
      {Number(value.uncoveredValuePen) > 0 && <Alert severity="warning">Las unidades clasificadas representan {formatCurrencyPen(value.physicalValuePen)} al precio pagado. Faltan {formatCurrencyPen(value.uncoveredValuePen)} por cubrir con la devolución financiera. La recepción no liquida ese saldo ni ejecuta otro reembolso.</Alert>}
      {value.blockedReason && <Alert severity="info">{value.blockedReason}</Alert>}
      <Typography variant="body2" color="text.secondary">La tabla muestra el destino actual, incluidas salidas de cuarentena. El historial de cierres conserva la clasificación original; las inspecciones se gestionan en Inventario y activos → Cuarentena y revisión.</Typography>
      {value.stockReleased && !value.delivered && value.items.some(item => item.remaining > 0) && <Alert severity="info">La reserva ya consta liberada por el flujo anterior. Las unidades sin clasificación en este historial no representan una nueva reposición pendiente.</Alert>}
      <TableContainer><Table size="small" aria-label="Unidades y recepciones acumuladas"><TableHead><TableRow>{['Producto', 'Compradas', 'Clasificadas', 'Sin clasificar aquí', 'Vendible / cuarentena / baja'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{value.items.map(item => <TableRow key={item.id}><TableCell>{item.name}<Typography variant="body2">{item.presentation}</Typography></TableCell><TableCell>{item.ordered}</TableCell><TableCell>{item.handled}</TableCell><TableCell>{item.remaining}</TableCell><TableCell>{item.restocked} / {item.quarantined} / {item.discarded}</TableCell></TableRow>)}</TableBody></Table></TableContainer>
      {value.allowedModes.length > 0 && <Stack component="form" onSubmit={prepare} sx={{ gap: 2 }}>
        <TextField select required label={value.currentClosure && value.delivered ? 'Registrar otra recepción parcial' : 'Decisión de cierre'} value={fields.mode} onChange={event => { setFields({ ...fields, mode: event.target.value, inspected: false }); setQuantities({}); }} disabled={locked}><MenuItem value="">Selecciona una decisión</MenuItem>{value.allowedModes.map(mode => <MenuItem key={mode} value={mode}>{RETURN_MODES[mode]}</MenuItem>)}</TextField>
        {fields.mode && <Alert severity="info">{explanations[fields.mode]}</Alert>}{fields.mode === 'CANCEL_UNDELIVERED' && value.stockReleased && <Alert severity="warning">La reserva ya figura liberada: se registra el cierre sin volver a sumar unidades.</Alert>}
        {physical && <><Button disabled={locked} onClick={() => setQuantities(Object.fromEntries(value.items.map(item => [item.id, { RESTOCK: String(item.remaining), QUARANTINE: '', DISCARD: '' }])))} startIcon={<Icon name="package" />} sx={{ alignSelf: 'flex-start' }}>Clasificar pendientes como vendibles</Button>
          <Typography variant="body2">Comprueba el estado físico. Cuarentena permanece fuera de venta hasta revisión posterior; Baja no repone stock.</Typography>
          <TableContainer><Table size="small" aria-label="Clasificar unidades de esta recepción"><TableHead><TableRow><TableCell>Producto / máximo</TableCell>{Object.values(RETURN_DISPOSITIONS).map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{value.items.filter(item => item.remaining > 0).map(item => <TableRow key={item.id}><TableCell>{item.name}<Typography variant="body2">Máximo {item.remaining}</Typography></TableCell>{Object.keys(RETURN_DISPOSITIONS).map(disposition => <TableCell key={disposition}><TextField value={quantities[item.id]?.[disposition] || ''} onChange={event => { const text = event.target.value; if (/^\d{0,10}$/.test(text)) setQuantities(current => ({ ...current, [item.id]: { ...current[item.id], [disposition]: text } })); }} disabled={locked} size="small" sx={{ minWidth: 92 }} slotProps={{ htmlInput: { inputMode: 'numeric', pattern: '[0-9]*', maxLength: 10, 'aria-label': `${RETURN_DISPOSITIONS[disposition]} · ${item.name}` } }} /></TableCell>)}</TableRow>)}</TableBody></Table></TableContainer></>}
        {fields.mode === 'RECEIVE_RETURN' && <TextField label="Referencia del acta o recepción física" required value={fields.receivingReference} onChange={event => setFields({ ...fields, receivingReference: event.target.value })} disabled={locked} helperText="8–100 caracteres. Usa una referencia distinta por lote recibido, sin repetir la de una recepción anterior." slotProps={{ htmlInput: { minLength: 8, maxLength: 100 } }} />}
        <TextField label="Motivo y evidencia de la decisión" required multiline minRows={2} value={fields.reason} onChange={event => setFields({ ...fields, reason: event.target.value })} disabled={locked} slotProps={{ htmlInput: { minLength: 8, maxLength: 500 } }} />
        <FormControlLabel control={<Checkbox checked={fields.inspected} onChange={event => setFields({ ...fields, inspected: event.target.checked })} disabled={locked} />} label="Revisé la entrega, la evidencia y las unidades declaradas; confirmo esta decisión" />
        <Button type="submit" variant="outlined" disabled={locked || !fields.mode || !fields.inspected} startIcon={<Icon name="check-circle" />}>Revisar cierre operativo</Button>
      </Stack>}
      {value.history.length > 0 && <><Typography variant="subtitle1">Cierres y recepciones registrados</Typography><TableContainer><Table size="small" aria-label="Historial de cierre operativo"><TableHead><TableRow>{['Cierre / fecha', 'Decisión / motivo', 'Referencia', 'Vendible / cuarentena / baja', 'Retención propia'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{value.history.map(row => <TableRow key={row.id}><TableCell>{row.code}<Typography variant="body2">{time(row.recordedAt)}</Typography></TableCell><TableCell sx={{ overflowWrap: 'anywhere', maxWidth: 300 }}>{RETURN_MODES[row.mode]}<Typography variant="body2">{row.reason}</Typography></TableCell><TableCell>{row.referenceMasked}</TableCell><TableCell>{row.restocked} / {row.quarantined} / {row.discarded}</TableCell><TableCell>{row.holdReleased ? 'Liberada para esta decisión' : 'Revisión financiera pendiente'}</TableCell></TableRow>)}</TableBody></Table></TableContainer></>}
      {value.hasMore && <Typography variant="body2">Los 50 cierres más recientes se muestran aquí; los contadores incluyen todo el historial.</Typography>}
    </>}
    <Dialog open={Boolean(proposal)} onClose={() => !saving && setProposal(null)} fullWidth maxWidth="sm" aria-labelledby="return-closure-title"><DialogTitle id="return-closure-title">Confirmar cierre operativo</DialogTitle><DialogContent><Stack sx={{ gap: 2, pt: 1 }}><Typography>{RETURN_MODES[proposal?.payload.mode]}</Typography><Typography>{proposal?.payload.reason}</Typography>
      {Object.keys(RETURN_DISPOSITIONS).map(disposition => <Typography key={disposition}>{RETURN_DISPOSITIONS[disposition]}: {proposal?.payload.lines.filter(line => line.disposition === disposition).reduce((sum, line) => sum + line.quantity, 0) || 0} unidades</Typography>)}
      <Typography variant="body2">No se devuelve dinero otra vez. Inventario, ticket y decisión se registran juntos; un resultado perdido se recupera con este mismo intento.</Typography>{error && <Alert severity="error">{error}</Alert>}
    </Stack></DialogContent><DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button disabled={saving} onClick={() => setProposal(null)}>Volver</Button><Button variant="contained" disabled={saving || blockedByOtherOperation} onClick={() => confirm(pending || proposal)} startIcon={<Icon name="check-circle" />}>{saving ? 'Registrando…' : pending ? 'Recuperar mismo cierre' : 'Confirmar cierre'}</Button></DialogActions></Dialog>
  </Stack>;
}
