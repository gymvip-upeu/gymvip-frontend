import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, LinearProgress, List, ListItemButton, ListItemText, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { createSupplementPosCommand, isUncertainPosFailure, supplementPosStorageKey, restoreSupplementPosCommand } from '../../../domain/usecase/supplementOrderUseCases.js';
import { formatCurrencyPen } from '../../../shared/utils/formatters.js';
import { Icon } from '../../components/common/Icons.jsx';

const memberLabel = row => row.fullName || [row.firstName, row.lastName].filter(Boolean).join(' ') || 'Socio registrado';
const emptyPage = { rows: [], loading: true, error: '', hasNext: false };

function SearchResults({ kind, open, scope, token, disabled, selectedId, onSelect }) {
  const { operational, catalog } = useApplicationServices();
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState({ query: '', page: 0, revision: 0 });
  const [result, setResult] = useState(emptyPage);
  const member = kind === 'members';
  const title = member ? 'Socio' : 'Productos';
  const { organizationId, branchId } = scope;
  useEffect(() => {
    if (!open || !branchId || !token) return;
    const controller = new AbortController();
    let current = true;
    setResult(emptyPage);
    const filters = { organizationId, branchId, query: search.query, page: search.page, size: 20 };
    const request = member
      ? operational.readWorkspaceSection('clients', filters, token, controller.signal)
      : catalog.listSupplements({ ...filters, availability: 'DISPONIBLE', published: true }, token);
    Promise.resolve(request).then(page => {
      if (!current) return;
      if (!Array.isArray(page?.content)) throw new Error('La consulta no devolvió una página válida.');
      setResult({ rows: page.content, loading: false, error: '', hasNext: Number.isInteger(page.totalPages) ? search.page + 1 < page.totalPages : page.content.length === 20 });
    }).catch(error => {
      if (current) setResult({ rows: [], loading: false, hasNext: false, error: error.status === 403 ? `No tienes permiso para consultar ${member ? 'socios' : 'productos'} en esta sede.` : `No se pudieron consultar ${member ? 'los socios' : 'los productos'}. Reintenta la búsqueda.` });
    });
    return () => { current = false; controller.abort(); };
  }, [open, token, organizationId, branchId, search, member, operational, catalog]);
  return <Box sx={{ minWidth: 0 }}>
    <Typography component="h3" variant="subtitle1" sx={{ mb: 1 }}>{title}</Typography>
    <Stack component="form" direction="row" sx={{ gap: 1, mb: 1 }} onSubmit={event => { event.preventDefault(); setSearch(previous => ({ query: typed.trim(), page: 0, revision: previous.revision + 1 })); }}>
      <TextField label={member ? 'Buscar socio' : 'Buscar producto'} value={typed} onChange={event => setTyped(event.target.value)} disabled={disabled} size="small" fullWidth />
      <Button type="submit" variant="outlined" disabled={disabled || result.loading}>Buscar</Button>
    </Stack>
    <Typography variant="caption" color="text.secondary">{search.query ? `Filtro aplicado: ${search.query}` : 'Sin filtro aplicado'} · Página {search.page + 1}</Typography>
    {!open && disabled ? <Typography sx={{ py: 2 }} color="text.secondary">Búsqueda bloqueada mientras recuperas la solicitud guardada.</Typography> : result.loading ? <LinearProgress sx={{ my: 2 }} aria-label={`Buscando ${member ? 'socios' : 'productos'}`} /> : result.error ?
      <Alert severity="error" sx={{ mt: 1 }} action={<Button color="inherit" size="small" disabled={disabled} onClick={() => setSearch(previous => ({ ...previous, revision: previous.revision + 1 }))}>Reintentar</Button>}>{result.error}</Alert> :
      !result.rows.length ? <Typography sx={{ py: 2 }} color="text.secondary">No hay {member ? 'socios' : 'productos disponibles'} con esta búsqueda en la sede.</Typography> :
        <List aria-label={member ? 'Socios encontrados' : 'Productos disponibles'} sx={{ maxHeight: { xs: 220, sm: 260 }, overflow: 'auto', border: 1, borderColor: 'divider', borderRadius: 1, my: 1 }}>
          {result.rows.map(row => <ListItemButton key={row.id} selected={row.id === selectedId} disabled={disabled || (member && row.status && row.status !== 'ACTIVO')} onClick={() => onSelect(row)}>
            <ListItemText primary={member ? memberLabel(row) : row.name} secondary={member ? row.memberCode || 'Ficha de socio' : `${row.brand || ''} · ${formatCurrencyPen(row.pricePen)} · ${row.stock ?? 'Consultar'} disponibles`} slotProps={{ primary: { sx: { overflowWrap: 'anywhere' } } }} />
          </ListItemButton>)}
        </List>}
    <Stack direction="row" sx={{ gap: 1, justifyContent: 'space-between', mt: 1 }}>
      <Button size="small" disabled={disabled || result.loading || search.page === 0} onClick={() => setSearch(previous => ({ ...previous, page: previous.page - 1 }))}>Anterior</Button>
      <Button size="small" disabled={disabled || result.loading || !result.hasNext} onClick={() => setSearch(previous => ({ ...previous, page: previous.page + 1 }))}>Siguiente</Button>
    </Stack>
  </Box>;
}

function PosForm({ open, onClose, scope, token, storageKey, onCreated }) {
  const { supplementOrder, uiPreferences, cashRegister } = useApplicationServices();
  const [restored] = useState(() => {
    try {
      if (!storageKey) throw new Error('Confirma tu cuenta, empresa y sede antes de registrar la venta.');
      const saved = uiPreferences.readPendingSale(storageKey);
      return { command: saved ? restoreSupplementPosCommand(saved.command, scope) : null, error: '' };
    } catch { return { command: null, error: 'No se pudo recuperar la solicitud guardada. Revisa los pedidos de esta sede antes de continuar; no se enviará una venta nueva.' }; }
  });
  const [member, setMember] = useState(restored.command ? { id: restored.command.payload.clientId, fullName: 'Socio del pedido pendiente' } : null);
  const [items, setItems] = useState(restored.command ? restored.command.payload.items.map((item, index) => ({ ...item, name: `Producto pendiente ${index + 1}` })) : []);
  const [notes, setNotes] = useState(restored.command?.payload.customerNotes || '');
  const [pending, setPending] = useState(restored.command);
  const [cashGate, setCashGate] = useState({ loading: true, available: false, error: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(restored.error || (restored.command ? 'Hay una solicitud pendiente de confirmar. Recupera el mismo pedido antes de registrar otra venta.' : ''));
  const mounted = useRef(true);
  const dispatching = useRef(false);
  useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (!open || pending) return;
    const controller = new AbortController();
    setCashGate({ loading: true, available: false, error: '' });
    cashRegister.list(scope, token, controller.signal)
      .then(result => { if (!controller.signal.aborted) setCashGate({ loading: false, available: result.capabilities.canOperate && result.items.some(row => row.status === 'ABIERTA' && row.environment === 'SANDBOX'), error: result.capabilities.canOperate ? '' : 'Tu cuenta o el entorno no permite operar la caja de esta sede.' }); })
      .catch(() => { if (!controller.signal.aborted) setCashGate({ loading: false, available: false, error: 'No pudimos consultar la caja. Actualiza antes de registrar otra venta.' }); });
    return () => controller.abort();
  }, [cashRegister, scope, token, open, pending]);
  const locked = busy || Boolean(pending) || Boolean(restored.error) || cashGate.loading || !cashGate.available;
  function addProduct(product) {
    setItems(previous => {
      const existing = previous.find(item => item.supplementId === product.id);
      if (existing) return previous.map(item => item === existing ? { ...item, quantity: Math.min(20, item.quantity + 1) } : item);
      if (previous.length >= 50) return previous;
      return [...previous, { supplementId: product.id, name: product.name, quantity: 1 }];
    });
  }
  async function submit() {
    if (dispatching.current || !scope.branchId || restored.error) return;
    if (!pending && (cashGate.loading || !cashGate.available)) { setError('Abre una caja de prueba en esta sede antes de crear otra venta.'); return; }
    let attempt = pending;
    try {
      if (!attempt) attempt = createSupplementPosCommand(scope, { clientId: member?.id, items, customerNotes: notes });
    } catch (problem) { setError(problem.message); return; }
    try { uiPreferences.savePendingSale(storageKey, { command: attempt }); }
    catch { setError('No se pudo conservar la solicitud en esta pestaña. No se envió la venta. Habilita su almacenamiento antes de reintentar.'); return; }
    dispatching.current = true;
    setBusy(true); setError(''); setPending(attempt);
    try {
      const order = await supplementOrder.createPosOrderApi(attempt.payload, attempt.scope, token);
      if (!mounted.current) return;
      try { uiPreferences.removeTabSetting(storageKey); }
      catch { setError('El pedido se confirmó, pero no se pudo limpiar su solicitud guardada. Conserva esta solicitud y vuelve a recuperarla antes de crear otra venta.'); return; }
      setPending(null); setItems([]); setMember(null); setNotes('');
      onCreated(order);
    } catch (problem) {
      if (!mounted.current) return;
      if (isUncertainPosFailure(problem)) {
        setError('No se confirmó el resultado. Los datos están protegidos: recupera el mismo pedido para evitar duplicarlo.');
      } else {
        try { uiPreferences.removeTabSetting(storageKey); }
        catch { setError('La venta fue rechazada, pero no se pudo limpiar su solicitud guardada. Recupera esta solicitud antes de continuar.'); return; }
        setPending(null);
        setError(problem.message || 'La venta no se registró. Revisa los datos y vuelve a intentar.');
      }
    } finally { dispatching.current = false; if (mounted.current) setBusy(false); }
  }
  return <Dialog open={open} onClose={() => !busy && onClose()} fullWidth maxWidth="md" aria-labelledby="supplement-pos-title" scroll="paper">
    <DialogTitle id="supplement-pos-title">Venta de mostrador · prueba</DialogTitle>
    <DialogContent dividers>
      <Alert severity="info" sx={{ mb: 2 }}>Usa datos sintéticos. El pedido quedará pendiente de pago; el efectivo se confirma después en la bandeja.</Alert>
      {!pending && cashGate.loading && <LinearProgress aria-label="Consultando caja de la sede" sx={{ mb: 2 }} />}
      {!pending && !cashGate.loading && !cashGate.available && <Alert severity="warning" sx={{ mb: 2 }}>{cashGate.error || 'No hay una caja de prueba abierta. Abre el turno desde Caja y finanzas antes de registrar esta venta.'}</Alert>}
      {error && <Alert severity={pending ? 'warning' : 'error'} sx={{ mb: 2 }} role="alert">{error}</Alert>}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
        <SearchResults kind="members" open={open && !pending && !restored.error} scope={scope} token={token} disabled={locked} selectedId={member?.id} onSelect={setMember} />
        <SearchResults kind="products" open={open && !pending && !restored.error} scope={scope} token={token} disabled={locked} onSelect={addProduct} />
      </Box>
      <Divider sx={{ my: 2 }} />
      <Typography component="h3" variant="subtitle1">Pedido para {member ? memberLabel(member) : 'un socio por seleccionar'}</Typography>
      {!items.length ? <Typography color="text.secondary" sx={{ my: 2 }}>Selecciona un producto para empezar el pedido.</Typography> : <Stack sx={{ gap: 2, my: 2 }}>
        {items.map(item => <Stack key={item.supplementId} direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1, alignItems: { sm: 'center' } }}>
          <Typography sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{item.name}</Typography>
          <TextField label={`Cantidad de ${item.name}`} type="number" size="small" value={item.quantity} disabled={locked} sx={{ width: { xs: '100%', sm: 160 } }}
            slotProps={{ htmlInput: { min: 1, max: 20, step: 1 } }} onChange={event => setItems(previous => previous.map(row => row === item ? { ...row, quantity: event.target.value === '' ? '' : Number(event.target.value) } : row))} />
          <Button color="error" disabled={locked} onClick={() => setItems(previous => previous.filter(row => row !== item))} aria-label={`Quitar ${item.name}`} startIcon={<Icon name="x-circle" />}>Quitar</Button>
        </Stack>)}
      </Stack>}
      <TextField label="Notas del pedido (opcional)" value={notes} onChange={event => setNotes(event.target.value)} disabled={locked} multiline minRows={2} fullWidth slotProps={{ htmlInput: { maxLength: 500 } }} />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>El importe final y las promociones se confirman al crear el pedido. Crear el pedido reserva las unidades durante 30 minutos.</Typography>
    </DialogContent>
    <DialogActions sx={{ px: 3, py: 2, gap: 1, flexWrap: 'wrap' }}>
      <Button disabled={busy} onClick={onClose}>{pending ? 'Cerrar y conservar solicitud' : 'Cancelar'}</Button>
      <Button variant="contained" disabled={busy || Boolean(restored.error) || (!pending && (locked || !member || !items.length))} onClick={submit} startIcon={<Icon name={pending ? 'refresh' : 'plus'} />}>{busy ? 'Consultando…' : pending ? 'Recuperar el mismo pedido' : 'Crear pedido pendiente'}</Button>
    </DialogActions>
  </Dialog>;
}

export default function SupplementPosDialog({ open, onClose, scope, onCreated }) {
  const { token, user } = useAuth();
  const { config } = useApplicationServices();
  let storageKey = null;
  try { storageKey = supplementPosStorageKey(user?.id || user?.accountId, scope, config.apiBaseUrl); } catch { /* An unresolved context blocks the write. */ }
  const contextKey = [token, storageKey || '', scope.organizationId || '', scope.branchId || ''].join('|');
  return <PosForm key={contextKey} open={open} onClose={onClose} scope={scope} token={token} storageKey={storageKey} onCreated={onCreated} />;
}
