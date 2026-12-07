import React, { useEffect, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';

const statusLabels = { PENDIENTE: 'Pendiente', APROBADA: 'Aprobada', RECHAZADA: 'Rechazada', CANCELADA: 'Cancelada' };

export default function MembershipTransfersPanel({ scope = {} }) {
  const { token } = useAuth();
  const { listMembershipTransfers, decideMembershipTransfer } = useApplicationServices().operational;
  const [attempt, setAttempt] = useState(0);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [decision, setDecision] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const { organizationId, branchId } = scope;
  useEffect(() => {
    const controller = new AbortController();
    setRows(null);
    setError('');
    listMembershipTransfers({ organizationId, branchId }, token, controller.signal)
      .then(data => { if (!controller.signal.aborted) setRows(data); })
      .catch(() => { if (!controller.signal.aborted) setError('No se pudieron cargar los traslados de este ámbito.'); });
    return () => controller.abort();
  }, [organizationId, branchId, token, attempt, listMembershipTransfers]);

  async function confirm() {
    if (busy || !reason.trim()) return;
    setBusy(true);
    setDecisionError('');
    try {
      await decideMembershipTransfer(decision.row.id, { status: decision.status, reason }, { organizationId, branchId }, token);
      setDecision(null);
      setAttempt(value => value + 1);
    } catch {
      setDecisionError('No se confirmó la decisión. Cierra y actualiza el listado antes de reintentar.');
    } finally {
      setBusy(false);
    }
  }
  return <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, my: 3, minWidth: 0 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between', mb: 2 }}>
      <div><Typography variant="h6" component="h2">Traslados de membresía</Typography>
        <Typography variant="body2" color="text.secondary">Revisa las solicitudes entre sedes de la empresa. La aprobación conserva las fechas y la cobertura contratada.</Typography></div>
      <Button onClick={() => setAttempt(value => value + 1)} disabled={busy}>Actualizar traslados</Button>
    </Stack>
    {error ? <Alert severity="error">{error}</Alert> : rows === null ? <LinearProgress aria-label="Cargando traslados" /> : !rows.length ?
      <Alert severity="info">No hay solicitudes de traslado en este ámbito.</Alert> :
      <TableContainer tabIndex={0} role="region" aria-label="Solicitudes de traslado">
        <Table size="small" sx={{ minWidth: 620 }}>
          <TableHead><TableRow>{['Socio y plan', 'Sede de origen', 'Sede de destino', 'Estado', 'Acciones'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead>
          <TableBody>{rows.map(row => <TableRow key={row.id}>
            <TableCell component="th" scope="row">{row.memberName}<Typography variant="body2" color="text.secondary">{row.planName}</Typography></TableCell>
            <TableCell>{row.originBranchName}</TableCell><TableCell>{row.destinationBranchName}</TableCell>
            <TableCell>{statusLabels[row.status] || 'Requiere revisión'}</TableCell>
            <TableCell>{row.status === 'PENDIENTE' ? <Stack direction="row" sx={{ gap: 1 }}>
              <Button variant="contained" onClick={() => { setDecision({ row, status: 'APROBADA' }); setReason(''); setDecisionError(''); }}>Aprobar</Button>
              <Button variant="outlined" onClick={() => { setDecision({ row, status: 'RECHAZADA' }); setReason(''); setDecisionError(''); }}>Rechazar</Button>
            </Stack> : row.decisionReason || '—'}</TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </TableContainer>}
    <Dialog open={Boolean(decision)} onClose={() => !busy && setDecision(null)} fullWidth maxWidth="sm" aria-labelledby="transfer-decision-title">
      <DialogTitle id="transfer-decision-title">{decision?.status === 'APROBADA' ? 'Aprobar traslado' : 'Rechazar traslado'}</DialogTitle>
      <DialogContent><Stack sx={{ gap: 2, pt: 1 }}>
        <Typography>{decision?.row.memberName} · {decision?.row.originBranchName} → {decision?.row.destinationBranchName}</Typography>
        {decisionError && <Alert severity="error">{decisionError}</Alert>}
        <TextField label="Motivo de la decisión" multiline minRows={3} required value={reason} disabled={busy} onChange={event => setReason(event.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} helperText="Se conservará en el historial de la solicitud." />
      </Stack></DialogContent>
      <DialogActions sx={{ p: 2, gap: 1 }}><Button disabled={busy} onClick={() => setDecision(null)}>Cancelar</Button>
        <Button variant="contained" disabled={busy || !reason.trim() || Boolean(decisionError)} onClick={confirm}>Confirmar decisión</Button></DialogActions>
    </Dialog>
  </Paper>;
}
