import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog, DialogActions, DialogContent, DialogTitle, TableContainer,
  Paper,
  LinearProgress,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';


const LICENSE_STATES = ['TRIAL', 'ACTIVA', 'POR_VENCER', 'VENCIDA', 'SUSPENDIDA', 'CANCELADA', 'DEMO'];
const sectionPadding = { xs: 2, sm: 3 };

function CommissionSection({ title, id, minWidth, empty, children }) {
  return <Paper component="section" variant="outlined" aria-labelledby={id} sx={{ p: sectionPadding, minWidth: 0 }}>
    <Typography id={id} component="h2" variant="h6" sx={{ mb: 2 }}>{title}</Typography>
    {empty ? <Typography variant="body2" color="text.secondary">{empty}</Typography> : <>
      <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'block', md: 'none' }, mb: 1 }}>Desliza la tabla para ver todas las columnas.</Typography>
      <TableContainer tabIndex={0} role="region" aria-labelledby={id}>
      <Table size="small" sx={{ minWidth, '& .MuiTableCell-root': { py: 1.25 } }}>{children}</Table>
      </TableContainer>
    </>}
  </Paper>;
}

export default function LicensesCommissionsPage() {
  const { listSaasPlansApi, listLicensesApi, listCommissionRulesApi, listCommissionLedgerApi, updateLicenseStatusApi, recordCommissionSettlementApi } = useApplicationServices().saasPlatform;

  const { token } = useAuth();
  const [plans, setPlans] = useState([]);
  const [licenses, setLicenses] = useState([]);
  const [rules, setRules] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [settlement, setSettlement] = useState(null);
  const [saving, setSaving] = useState(false);
  const [settlementError, setSettlementError] = useState('');
  const attempts = useRef(new Map());
  const money = value => value == null ? 'Pendiente' : `S/ ${Number(value).toFixed(2)}`;
  const openSettlement = item => {
    if (item.verificationStatus !== 'VERIFIED_SOURCE' || !(Number(item.collectibleAmountPen) > 0)) return;
    setSettlementError('');
    setSettlement({ item, reference: '', paidAt: '', notes: '', ...(attempts.current.get(item.id)?.form || {}) });
  };

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [p, l, r, lg] = await Promise.all([
        listSaasPlansApi(token),
        listLicensesApi(token),
        listCommissionRulesApi(token),
        listCommissionLedgerApi(token),
      ]);
      setPlans(Array.isArray(p) ? p : []);
      const licList = Array.isArray(l) ? l : [];
      setLicenses(licList);
      setRules(Array.isArray(r) ? r : []);
      setLedger(Array.isArray(lg) ? lg : []);
    } catch (err) {
      setError(err.message || 'Error al cargar licencias y ledger de comisiones.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleChangeLicenseState = async (lic, nextStatus) => {
    setError('');
    setNotice('');
    try {
      await updateLicenseStatusApi(token, lic.organizationId, {
        planCode: lic.planCode,
        status: nextStatus,
        notes: `Cambio manual a ${nextStatus}`,
      });
      setNotice(`Licencia de ${lic.organizationName} actualizada a ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      setError(err.message || 'No se pudo actualizar el estado de la licencia.');
    }
  };

  const saveSettlement = async event => {
    event.preventDefault();
    setSettlementError('');
    const item = settlement.item;
    if (item.verificationStatus !== 'VERIFIED_SOURCE' || !(Number(item.collectibleAmountPen) > 0)) return;
    let attempt = attempts.current.get(item.id);
    if (!attempt) {
      const payload = {
        requestId: crypto.randomUUID(), amountPen: Number(item.collectibleAmountPen),
        reference: settlement.reference.trim(), paidAt: new Date(settlement.paidAt).toISOString(),
        notes: settlement.notes.trim() || null,
      };
      attempt = { payload, form: { reference: settlement.reference, paidAt: settlement.paidAt, notes: settlement.notes } };
      attempts.current.set(item.id, attempt);
    }
    setSaving(true);
    try {
      await recordCommissionSettlementApi(token, item.id, attempt.payload);
      attempts.current.delete(item.id);
      setSettlement(null);
      setNotice('Cobro de comisión registrado con su comprobante.');
      await loadAll();
    } catch (reason) {
      if (reason.status && reason.status < 500) attempts.current.delete(item.id);
      setSettlementError(reason.message || 'No se confirmó el registro. Reintenta con los mismos datos.');
    } finally { setSaving(false); }
  };

  return (
    <Stack sx={{ width: '100%', maxWidth: 1360, mx: 'auto', minWidth: 0, gap: { xs: 2.5, md: 3.5 }, p: { xs: 1, md: 3 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, gap: 2.5 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h1" variant="h4" sx={{ mb: 1 }}>Licencias SaaS y comisiones</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: '65ch' }}>Gestiona las licencias de cada empresa y registra los cobros de comisión ya conciliados.</Typography>
        </Box>
        <Button variant="outlined" startIcon={<Icon name="refresh" size={16} />} disabled={loading} onClick={loadAll}>Actualizar</Button>
      </Stack>

      {loading && <LinearProgress aria-label="Consultando licencias y comisiones" />}
      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="success">{notice}</Alert>}

      {(plans.length > 0 || (!loading && !error)) && <Box component="section" aria-labelledby="saas-plans-title">
        <Typography id="saas-plans-title" component="h2" variant="h6" sx={{ mb: 2 }}>Planes SaaS</Typography>
        <Box sx={{ display: 'grid', gap: { xs: 1.5, md: 2.5 }, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' } }}>
          {plans.map(plan => <Card variant="outlined" key={plan.id ?? plan.code}>
            <CardContent sx={{ p: sectionPadding }}>
              <Stack direction="row" sx={{ alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.25 }}>
                <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 650, overflowWrap: 'anywhere' }}>{plan.name}</Typography>
                <Chip label={plan.code} size="small" variant="outlined" />
              </Stack>
              <Typography variant="h5" color="primary.main" sx={{ mt: 1.5, fontVariantNumeric: 'tabular-nums' }}>{money(plan.monthlyFeePen)} <Typography component="span" variant="body2" color="text.secondary">/ mes</Typography></Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Hasta {plan.maxBranches} {Number(plan.maxBranches) === 1 ? 'sede' : 'sedes'} · {plan.maxUsers} cuentas de personal</Typography>
              <Typography variant="body2" color="text.secondary">Comisión {(Number(plan.transactionCommissionPct) * 100).toFixed(2)}%</Typography>
            </CardContent>
          </Card>)}
        </Box>
        {!plans.length && <Typography color="text.secondary">Todavía no hay planes disponibles.</Typography>}
      </Box>}

      {!loading && !error && <>
        <CommissionSection id="company-licenses-title" title="Licencias por empresa" minWidth={570} empty={!licenses.length && 'Todavía no hay licencias registradas.'}>
            <TableHead>
              <TableRow>
                <TableCell>Empresa</TableCell>
                <TableCell>Plan</TableCell>
                <TableCell>Estado actual</TableCell>
                <TableCell>Cambiar estado</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {licenses.map((lic) => (
                <TableRow key={lic.id}>
                  <TableCell>{lic.organizationName}</TableCell>
                  <TableCell>{lic.planCode}</TableCell>
                  <TableCell><Chip label={lic.status} size="small" /></TableCell>
                  <TableCell>
                    <TextField
                      select
                      size="small"
                      value={lic.status}
                      slotProps={{ select: { inputProps: { 'aria-label': `Cambiar estado de ${lic.organizationName}` } } }}
                      onChange={(e) => handleChangeLicenseState(lic, e.target.value)}
                      sx={{ minWidth: 160 }}
                    >
                      {LICENSE_STATES.map((st) => (
                        <MenuItem key={st} value={st}>{st}</MenuItem>
                      ))}
                    </TextField>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
        </CommissionSection>

        <CommissionSection id="commission-rules-title" title={`Reglas activas de comisión (${rules.length})`} minWidth={490} empty={!rules.length && 'Todavía no hay reglas activas.'}>
                <TableHead>
                  <TableRow>
                    <TableCell>Operación</TableCell>
                    <TableCell>Tipo</TableCell>
                    <TableCell>Tasa GYM VIP</TableCell>
                    <TableCell>Pasarela Ref.</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rules.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>{r.operationType}</TableCell>
                      <TableCell>{r.commissionType}</TableCell>
                      <TableCell>{(Number(r.percentageRate) * 100).toFixed(2)}%</TableCell>
                      <TableCell>{(Number(r.gatewayPassthroughPct) * 100).toFixed(2)}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
        </CommissionSection>

        <CommissionSection id="commission-ledger-title" title="Liquidaciones de comisión" minWidth={850} empty={!ledger.length && 'Aún no existen movimientos liquidados.'}>
            <TableHead>
              <TableRow>
                <TableCell>Empresa</TableCell>
                <TableCell>Operación</TableCell>
                <TableCell>Bruto</TableCell>
                <TableCell>Pasarela</TableCell>
                <TableCell>Comisión original / pendiente</TableCell>
                <TableCell>Neto Gimnasio</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell align="right">Acción</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {ledger.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.organizationName}</TableCell>
                  <TableCell>{item.operationType}</TableCell>
                  <TableCell>{money(item.grossAmountPen)}</TableCell>
                  <TableCell>{money(item.gatewayFeePen)}</TableCell>
                  <TableCell>{money(item.platformCommissionPen)} / {money(item.collectibleAmountPen)}</TableCell>
                  <TableCell>{money(item.gymNetAmountPen)}</TableCell>
                  <TableCell><Stack spacing={0.5}><Chip label={item.ledgerStatus} size="small" />{item.verificationStatus !== 'VERIFIED_SOURCE' && <Chip label="Fuente pendiente de verificar" color="warning" size="small" />}</Stack></TableCell>
                  <TableCell align="right">
                    {item.verificationStatus === 'VERIFIED_SOURCE' && ['CALCULADA', 'FACTURADA'].includes(item.ledgerStatus) && item.operationType !== 'MEMBERSHIP_REFUND' && Number(item.collectibleAmountPen) > 0 && (
                      <Button variant="outlined" size="small" startIcon={<Icon name="file-text" size={16} />} onClick={() => openSettlement(item)}>Registrar cobro comprobado</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
        </CommissionSection>
      </>}
      {settlement && <Dialog open fullWidth maxWidth="sm" onClose={() => !saving && setSettlement(null)}>
        <form onSubmit={saveSettlement}>
          <DialogTitle>Registrar cobro de comisión</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Typography>{settlement.item.organizationName} · {money(settlement.item.collectibleAmountPen)}</Typography>
              <Alert severity="info">Registra un cobro ya realizado. Conserva el comprobante para la conciliación.</Alert>
              {settlementError && <Alert severity="error">{settlementError}</Alert>}
              {attempts.current.has(settlement.item.id) && <Alert severity="warning">La respuesta anterior no fue confirmada. Reintenta para verificar el mismo registro.</Alert>}
              <TextField required label="Referencia del comprobante" value={settlement.reference} disabled={saving || attempts.current.has(settlement.item.id)}
                slotProps={{ htmlInput: { minLength: 8, maxLength: 150 } }} onChange={event => setSettlement({ ...settlement, reference: event.target.value })} />
              <TextField required label="Fecha y hora del cobro" type="datetime-local" value={settlement.paidAt} disabled={saving || attempts.current.has(settlement.item.id)}
                slotProps={{ inputLabel: { shrink: true } }} onChange={event => setSettlement({ ...settlement, paidAt: event.target.value })} />
              <TextField label="Observación" multiline minRows={2} value={settlement.notes} disabled={saving || attempts.current.has(settlement.item.id)}
                slotProps={{ htmlInput: { maxLength: 2000 } }} onChange={event => setSettlement({ ...settlement, notes: event.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ flexWrap: 'wrap', gap: 1, p: 2 }}><Button disabled={saving} onClick={() => setSettlement(null)}>Cerrar</Button>
            <Button disabled={saving} type="submit" variant="contained">{saving ? 'Registrando…' : 'Guardar comprobante'}</Button></DialogActions>
        </form>
      </Dialog>}
    </Stack>
  );
}
