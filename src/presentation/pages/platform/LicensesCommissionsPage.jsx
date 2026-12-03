import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Dialog, DialogActions, DialogContent, DialogTitle, TableContainer,
  Grid,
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


const LICENSE_STATES = ['TRIAL', 'ACTIVA', 'POR_VENCER', 'VENCIDA', 'SUSPENDIDA', 'CANCELADA', 'DEMO'];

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
    <Box sx={{ p: { xs: 1.5, md: 3 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3}>
        <Box>
          <Typography variant="h4">Licencias SaaS y Ledger de Comisiones</Typography>
          <Typography variant="body2" color="text.secondary">
            Las comisiones provienen de cobros conciliados. Registra su cobro con fecha y comprobante; esta acción no realiza una transferencia.
          </Typography>
        </Box>
        <Button variant="outlined" onClick={loadAll}>Actualizar</Button>
      </Stack>

      {loading && <LinearProgress sx={{ mb: 2 }} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }}>{notice}</Alert>}

      <Grid container spacing={2.5} mb={3}>
        {plans.map((p) => (
          <Grid size={{ xs: 12, md: 4 }} key={p.id}>
            <Card>
              <CardContent>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="h6">{p.name}</Typography>
                  <Chip label={p.code} color="primary" size="small" />
                </Stack>
                <Typography variant="h5" color="primary.main" sx={{ mt: 1 }}>
                  S/ {Number(p.monthlyFeePen).toFixed(2)} / mes
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Hasta {p.maxBranches} sedes · {p.maxUsers} cuentas de personal · Comisión {(Number(p.transactionCommissionPct) * 100).toFixed(2)}%
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" mb={2}>Ciclo de Vida de Licencias</Typography>
          <TableContainer><Table size="small">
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
          </Table></TableContainer>
        </CardContent>
      </Card>

      <Grid container spacing={2.5} mb={3}>
        <Grid size={{ xs: 12 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" mb={2}>Reglas Activas de Comisión ({rules.length})</Typography>
              <Divider sx={{ mb: 1.5 }} />
              <TableContainer><Table size="small">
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
              </Table></TableContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Card>
        <CardContent>
          <Typography variant="h6" mb={2}>Ledger de Liquidaciones</Typography>
          <TableContainer><Table size="small">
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
                      <Button size="small" onClick={() => openSettlement(item)}>Registrar cobro comprobado</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {!ledger.length && (
                <TableRow>
                  <TableCell colSpan={8} align="center">Aún no existen movimientos liquidados.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table></TableContainer>
        </CardContent>
      </Card>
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
          <DialogActions><Button disabled={saving} onClick={() => setSettlement(null)}>Cerrar</Button>
            <Button disabled={saving} type="submit" variant="contained">{saving ? 'Registrando…' : 'Guardar comprobante'}</Button></DialogActions>
        </form>
      </Dialog>}
    </Box>
  );
}
