import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, TextField, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext';
import { httpClient } from '../../api/httpClient';
import { reconcileMembershipFee, recordMembershipRefund } from '../../api/commercialChangesApi';
import { listCommissionSettlementsApi } from '../../api/saasPlatformApi';
import { hasPermission, isSuperAdminAccount } from '../../security/permissionsService';

const amount = value => value == null ? 'Pendiente' : Number(value).toLocaleString('es-PE', { style: 'currency', currency: 'PEN' });
const statusLabel = { PENDING_TERMS: 'Condiciones pendientes', PENDING_FEE: 'Coste de pasarela pendiente', READY: 'Calculado para conciliar' };

export default function FinancialBreakdownPanel({ scope }) {
  const { user, token } = useAuth();
  const platform = isSuperAdminAccount(user);
  const organizationId = scope?.organizationId || '';
  const branchId = scope?.branchId || '';
  const [rows, setRows] = useState([]);
  const [collections, setCollections] = useState([]);
  const [collectionError, setCollectionError] = useState('');
  const corporate = platform || user?.roles?.some(role => ['ADMIN_EMPRESA', 'ADMIN', 'GERENTE_GENERAL', 'GERENTE', 'CONTADOR', 'AUDITOR_EMPRESA', 'AUDITOR'].includes(String(role).toUpperCase().replace(/^ROLE_/, '')));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const [action, setAction] = useState(null);
  const [form, setForm] = useState({ amount: '', reference: '', reason: '' });
  const [mutationError, setMutationError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const attempts = useRef(new Map());
  const companyAdmin = platform || user?.roles?.some(role => ['ADMIN_EMPRESA', 'ADMIN'].includes(String(role).toUpperCase().replace(/^ROLE_/, '')));
  const frozen = action && attempts.current.has(action.row.paymentId + ':' + action.kind);
  const openAction = (row, kind) => {
    const previous = attempts.current.get(row.paymentId + ':' + kind);
    setForm(previous ? { amount: String(previous.amountPen ?? previous.gatewayFeePen), reference: previous.reference, reason: previous.reason || '' } : { amount: '', reference: '', reason: '' });
    setAction({ row, kind }); setMutationError(''); setNotice('');
  };
  const submitAction = async event => {
    event.preventDefault();
    const key = action.row.paymentId + ':' + action.kind;
    const payload = attempts.current.get(key) || (action.kind === 'fee'
      ? { gatewayFeePen: Number(form.amount), reference: form.reference.trim() }
      : { requestId: globalThis.crypto.randomUUID(), amountPen: Number(form.amount), reference: form.reference.trim(), reason: form.reason.trim() });
    attempts.current.set(key, payload);
    setSaving(true); setMutationError('');
    try {
      if (action.kind === 'fee') await reconcileMembershipFee(action.row.paymentId, payload, token);
      else await recordMembershipRefund(action.row.paymentId, payload, token);
      attempts.current.delete(key);
      setAction(null); setNotice('Evidencia financiera registrada.'); setRevision(value => value + 1);
    } catch (reason) {
      if (reason.status >= 400 && reason.status < 500) attempts.current.delete(key);
      setMutationError(reason.message);
    } finally { setSaving(false); }
  };
  useEffect(() => {
    if (platform && !organizationId) return undefined;
    const controller = new AbortController();
    const query = new URLSearchParams();
    if (organizationId) query.set('organizationId', organizationId);
    if (branchId) query.set('branchId', branchId);
    setLoading(true); setError(''); setRows([]); setAction(null);
    httpClient('/api/v1/organization/financials?' + query, { signal: controller.signal }, token)
      .then(async response => {
        if (!response.ok) throw new Error((await response.json().catch(() => ({}))).message || 'No se pudo consultar el desglose financiero.');
        return response.json();
      })
      .then(value => { if (!controller.signal.aborted) setRows(Array.isArray(value) ? value : []); })
      .catch(reason => { if (!controller.signal.aborted) setError(reason.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [organizationId, branchId, platform, token, revision]);
  useEffect(() => {
    let current = true;
    setCollections([]); setCollectionError('');
    if (!corporate || platform && !organizationId) return undefined;
    listCommissionSettlementsApi(token, organizationId)
      .then(value => { if (current) setCollections(Array.isArray(value) ? value : []); })
      .catch(reason => { if (current) setCollectionError(reason.message); });
    return () => { current = false; };
  }, [corporate, platform, organizationId, token, revision]);
  return (
    <Paper sx={{ p: 3 }}>
      <Stack spacing={2}>
        <Typography variant="h6">Desglose de membresías</Typography>
        <Typography variant="body2">Los importes calculados conservan el descuento aplicado, la comisión y las devoluciones. La conciliación y liquidación mantienen su propio estado.</Typography>
        {notice && <Alert severity="success">{notice}</Alert>}
        {platform && !organizationId ? <Alert severity="info">Selecciona una empresa desde la consola para consultar su operación.</Alert> : <>
          <Button variant="outlined" onClick={() => setRevision(value => value + 1)} disabled={loading}>Actualizar desglose</Button>
          {loading && <Typography role="status">Consultando operaciones…</Typography>}
          {error && <Alert severity="error">{error}</Alert>}
          {!!rows.length && <TableContainer>
            <Table size="small" aria-label="Desglose financiero de membresías">
              <TableHead><TableRow>{['Pago', 'Tarifa', 'Descuento', 'Cobrado', 'Devuelto', 'Comisión GYM VIP', 'Pasarela', 'Neto original', 'Neto tras devoluciones', 'Estado', 'Acciones'].map(title => <TableCell key={title}>{title}</TableCell>)}</TableRow></TableHead>
              <TableBody>{rows.map(row => <TableRow key={row.paymentId}>
                <TableCell>{row.paymentId}</TableCell>
                {[row.listedAmountPen, row.discountAmountPen, row.paidAmountPen, row.refundedAmountPen, row.platformCommissionPen, row.gatewayFeePen, row.gymNetAmountPen, row.netAfterRefundPen].map((value, index) => <TableCell key={index}>{amount(value)}</TableCell>)}
                <TableCell>{statusLabel[row.status] || row.status}</TableCell>
                <TableCell><Stack spacing={1}>
                  {companyAdmin && row.gatewayFeePen == null && <Button size="small" onClick={() => openAction(row, 'fee')}>Conciliar coste</Button>}
                  {companyAdmin && hasPermission(user, 'payments.refund') && Number(row.paidAmountPen) > Number(row.refundedAmountPen || 0) && <Button size="small" onClick={() => openAction(row, 'refund')}>Registrar devolución</Button>}
                </Stack></TableCell>
              </TableRow>)}</TableBody>
            </Table>
          </TableContainer>}
          {!rows.length && !loading && !error && <Typography>No hay operaciones registradas para este contexto.</Typography>}
        </>}
        {corporate && !(platform && !organizationId) && <Stack spacing={1}>
          <Typography variant="h6">Comisiones cobradas por GYM VIP</Typography>
          <Typography variant="body2">Comprobantes registrados por la plataforma, con fecha del cobro. La consulta no realiza transferencias.</Typography>
          {collectionError && <Alert severity="error">{collectionError}</Alert>}
          {!!collections.length && <TableContainer><Table size="small" aria-label="Comprobantes de comisión">
            <TableHead><TableRow>{['Fecha (Lima)', 'Importe', 'Referencia', 'Observación'].map(title => <TableCell key={title}>{title}</TableCell>)}</TableRow></TableHead>
            <TableBody>{collections.map(item => <TableRow key={item.id}>
              <TableCell>{new Date(item.paidAt).toLocaleString('es-PE', { timeZone: 'America/Lima' })}</TableCell>
              <TableCell>{amount(item.amountPen)}</TableCell><TableCell>{item.reference}</TableCell><TableCell>{item.notes || '—'}</TableCell>
            </TableRow>)}</TableBody>
          </Table></TableContainer>}
          {!collections.length && !collectionError && <Typography variant="body2">Todavía no hay cobros de comisión registrados.</Typography>}
        </Stack>}
        <Dialog open={Boolean(action)} onClose={() => !saving && setAction(null)} maxWidth="sm" fullWidth>
          <form onSubmit={submitAction}>
            <DialogTitle>{action?.kind === 'fee' ? 'Conciliar coste de pasarela' : 'Registrar devolución verificada'}</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                <Typography variant="body2">{action?.kind === 'fee' ? 'Registra el coste real respaldado por una referencia de conciliación.' : 'Registra evidencia de una devolución ya realizada. En pagos digitales, el servidor comprueba el importe devuelto con la pasarela.'}</Typography>
                {mutationError && <Alert severity="error">{mutationError}</Alert>}
                {frozen && !saving && <Alert severity="info">El resultado del intento anterior está pendiente de confirmar. Reintentar conserva los mismos datos e identificador.</Alert>}
                <TextField required disabled={saving || Boolean(frozen)} label="Importe (S/)" type="number" slotProps={{ htmlInput: { min: action?.kind === 'fee' ? 0 : 0.01, step: '0.01', max: action?.row.paidAmountPen } }} value={form.amount} onChange={event => setForm({ ...form, amount: event.target.value })} />
                <TextField required disabled={saving || Boolean(frozen)} label="Referencia de evidencia" slotProps={{ htmlInput: { minLength: 8 } }} value={form.reference} onChange={event => setForm({ ...form, reference: event.target.value })} />
                {action?.kind === 'refund' && <TextField required disabled={saving || Boolean(frozen)} multiline minRows={2} label="Motivo de devolución" slotProps={{ htmlInput: { minLength: 8 } }} value={form.reason} onChange={event => setForm({ ...form, reason: event.target.value })} />}
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button disabled={saving} onClick={() => setAction(null)}>Cerrar</Button>
              <Button disabled={saving} type="submit" variant="contained">{frozen ? 'Reintentar registro' : 'Guardar evidencia'}</Button>
            </DialogActions>
          </form>
        </Dialog>
      </Stack>
    </Paper>
  );
}
