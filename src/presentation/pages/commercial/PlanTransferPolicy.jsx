import React, { useEffect, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, LinearProgress, Stack, Switch, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { normalizeRoleCode } from '../../../domain/policy/permissionsService.js';

export default function PlanTransferPolicy({ plan, organizationId }) {
  const { token, user } = useAuth();
  const { readPlanTransferPolicy, updatePlanTransferPolicy } = useApplicationServices().operational;
  const [open, setOpen] = useState(false);
  const [policy, setPolicy] = useState(null);
  const [allowed, setAllowed] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setPolicy(null);
    setError('');
    setReason('');
    readPlanTransferPolicy(plan.id, organizationId, token, controller.signal)
      .then(value => {
        if (!controller.signal.aborted) {
          if (typeof value.allowed !== 'boolean' || !Number.isInteger(value.revision)) throw new Error();
          setPolicy(value);
          setAllowed(value.allowed);
        }
      })
      .catch(() => { if (!controller.signal.aborted) setError('No se pudo consultar la política. Actualiza antes de guardar.'); });
    return () => controller.abort();
  }, [open, plan.id, organizationId, token, attempt, readPlanTransferPolicy]);
  async function save() {
    if (busy || !policy || !reason.trim()) return;
    setBusy(true);
    try {
      await updatePlanTransferPolicy(plan.id, { allowed, expectedRevision: policy.revision, reason }, organizationId, token);
      setOpen(false);
    } catch {
      setPolicy(null);
      setError('No se confirmó el cambio. Actualiza la política antes de reintentar.');
    } finally { setBusy(false); }
  }
  const roles = (user?.roles || []).map(normalizeRoleCode);
  if (roles.includes('GERENTE_SEDE') || !roles.some(role => ['SUPER_ADMIN', 'ADMIN_EMPRESA', 'ADMIN', 'GERENTE_GENERAL', 'GERENTE'].includes(role))) return null;
  return <>
    <Button size="small" variant="outlined" onClick={() => setOpen(true)}>Traslados</Button>
    <Dialog open={open} onClose={() => !busy && setOpen(false)} fullWidth maxWidth="sm" aria-labelledby={'plan-transfer-' + plan.id}>
      <DialogTitle id={'plan-transfer-' + plan.id}>Política de traslado</DialogTitle>
      <DialogContent><Stack sx={{ gap: 2, pt: 1 }}>
        <Typography>{plan.name}</Typography>
        <Typography variant="body2">Permite solicitar el cambio a otra sede activa de la misma empresa. Cada traslado requiere revisión y conserva la vigencia contratada.</Typography>
        {error && <Alert severity="error" action={<Button onClick={() => setAttempt(value => value + 1)}>Actualizar</Button>}>{error}</Alert>}
        {!policy && !error && <LinearProgress aria-label="Consultando política" />}
        <FormControlLabel control={<Switch checked={allowed} disabled={!policy || busy} onChange={event => setAllowed(event.target.checked)} />} label="Permitir solicitudes de traslado" />
        <TextField label="Motivo del cambio" multiline minRows={2} required value={reason} onChange={event => setReason(event.target.value)} disabled={!policy || busy} slotProps={{ htmlInput: { maxLength: 500 } }} />
      </Stack></DialogContent>
      <DialogActions sx={{ p: 2, gap: 1 }}><Button disabled={busy} onClick={() => setOpen(false)}>Cancelar</Button>
        <Button variant="contained" disabled={busy || !policy || !reason.trim() || allowed === policy.allowed} onClick={save}>Guardar política</Button></DialogActions>
    </Dialog>
  </>;
}
