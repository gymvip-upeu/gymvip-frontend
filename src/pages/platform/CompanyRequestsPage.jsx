import { config } from '../../config/environment.js';
import { Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel } from '@mui/material';
import { recordCompanyVerificationApi, verifyCompanyRucApi } from '../../api/saasPlatformApi';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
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
import { useAuth } from '../../contexts/AuthContext';
import {
  approveCompanyRequestApi,
  listCompanyRequestsApi,
  reviewCompanyRequestApi,
  resendCompanyInvitationApi,
} from '../../api/saasPlatformApi';

const STATUS_OPTIONS = ['', 'RECIBIDA', 'EN_REVISION', 'OBSERVADA', 'APROBADA', 'INVITACION_ENVIADA', 'ACTIVADA', 'RECHAZADA', 'ARCHIVADA'];

function invitationFeedback(status) {
  if (status === 'PENDING') return 'Invitación en cola. Consulta el estado de la solicitud para comprobar el envío.';
  if (status === 'UNCONFIGURED') return 'Empresa aprobada. Comprueba el canal de correo para enviar las instrucciones de primer acceso.';
  if (status === 'SIMULATED') return 'La invitación está en simulación. El proveedor no envió un correo.';
  if (status === 'FAILED') return 'El correo no pudo enviarse. Revisa Integraciones y vuelve a enviar la invitación.';
  if (status === 'ACCEPTED') return 'El proveedor aceptó la invitación.';
  return 'La solicitud ya fue procesada.';
}

export default function CompanyRequestsPage() {
  const { token } = useAuth();
  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [notesById, setNotesById] = useState({});
  const [verification, setVerification] = useState(null);
  const [savingVerification, setSavingVerification] = useState(false);
  const [verificationError, setVerificationError] = useState('');
  const [checkingRuc, setCheckingRuc] = useState(false);
  const [fiscalResult, setFiscalResult] = useState(null);
  const openVerification = (request) => {
    setVerificationError('');
    setFiscalResult(null);
    setVerification({
      id: request.id,
      ruc: request.ruc,
      fiscalStatus: request.fiscalStatus ?? 'OBSERVADO',
      fiscalCondition: request.fiscalCondition ?? 'OBSERVADO',
      verifiedBusinessName: request.verifiedBusinessName ?? '',
      representativeEvidence: request.representativeEvidence ?? '',
      contactConfirmed: Boolean(request.verifiedContactAt),
    });
  };

  const checkRuc = async () => {
    const id = verification.id;
    setCheckingRuc(true);
    setVerificationError('');
    setFiscalResult(null);
    try {
      const result = await verifyCompanyRucApi(token, id);
      if (!result.success) throw new Error(result.message || 'La consulta fiscal no pudo completarse.');
      setFiscalResult(result);
      setVerification(current => current?.id === id ? {
        ...current,
        fiscalStatus: result.fiscalStatus === 'ACTIVO' ? 'ACTIVO' : 'OBSERVADO',
        fiscalCondition: result.fiscalCondition === 'HABIDO' ? 'HABIDO' : 'OBSERVADO',
        verifiedBusinessName: result.businessName || current.verifiedBusinessName,
      } : current);
      await loadRequests();
    } catch (reason) {
      setVerificationError(reason.message || 'No se pudo consultar el RUC. Puedes revisar nuevamente cuando el servicio esté disponible.');
    } finally {
      setCheckingRuc(false);
    }
  };

  const loadRequests = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const data = await listCompanyRequestsApi(token, statusFilter);
      setRequests(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'No se pudieron consultar las solicitudes de afiliación.');
    } finally {
      setLoading(false);
    }
  }, [token, statusFilter]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const saveVerification = async (event) => {
    event.preventDefault();
    setSavingVerification(true);
    setVerificationError('');
    try {
      await recordCompanyVerificationApi(token, verification.id, {
        fiscalStatus: verification.fiscalStatus,
        fiscalCondition: verification.fiscalCondition,
        verifiedBusinessName: verification.verifiedBusinessName,
        representativeEvidence: verification.representativeEvidence,
        contactConfirmed: verification.contactConfirmed,
      });
      setVerification(null);
      await loadRequests();
    } catch (err) {
      setVerificationError(err.message);
    } finally {
      setSavingVerification(false);
    }
  };

  const handleReview = async (id, nextStatus) => {
    setError('');
    setNotice('');
    try {
      await reviewCompanyRequestApi(token, id, {
        status: nextStatus,
        notes: notesById[id] || `Actualizado a ${nextStatus}`,
      });
      setNotice(`Solicitud actualizada al estado ${nextStatus}.`);
      await loadRequests();
    } catch (err) {
      setError(err.message || 'Error al actualizar estado.');
    }
  };

  const handleApproveAndProvision = async (id) => {
    setError('');
    setNotice('');
    try {
      const res = await approveCompanyRequestApi(token, id, true);
      setNotice(invitationFeedback(res.emailStatus));
      await loadRequests();
    } catch (err) {
      setError(err.message || 'No se pudo aprobar y aprovisionar la empresa.');
    }
  };

  const handleInvite = async (id) => {
    setError('');
    setNotice('');
    try {
      const res = await resendCompanyInvitationApi(token, id);
      setNotice(invitationFeedback(res.emailStatus));
      await loadRequests();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2} mb={3}>
        <Box>
          <Typography variant="h4">Solicitudes de Afiliación B2B</Typography>
          <Typography variant="body2" color="text.secondary">
            Solicitudes recibidas desde la app y el portal público. Revisa los datos y la identidad antes de aprobar la afiliación.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5}>
          <TextField
            select
            size="small"
            label="Filtrar estado"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            sx={{ minWidth: 180 }}
          >
            {STATUS_OPTIONS.map((opt) => (
              <MenuItem key={opt || 'ALL'} value={opt}>{opt || 'Todos los estados'}</MenuItem>
            ))}
          </TextField>
          <Button variant="contained" onClick={loadRequests}>Refrescar</Button>
        </Stack>
      </Stack>

      {loading && <LinearProgress sx={{ mb: 2 }} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }}>{notice}</Alert>}

      <Card>
        <CardContent>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Tracking</TableCell>
                <TableCell>Razón Social / Comercial</TableCell>
                <TableCell>RUC · Ubicación</TableCell>
                <TableCell>Contacto</TableCell>
                <TableCell>Plan</TableCell>
                <TableCell>Estado</TableCell>
                <TableCell>Observación</TableCell>
                <TableCell align="right">Acciones</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {requests.map((req) => (
                <TableRow key={req.id}>
                  <TableCell><Chip label={req.trackingCode} size="small" color="primary" variant="outlined" /></TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>{req.commercialName || req.businessName}</Typography>
                    <Typography variant="caption" color="text.secondary">{req.businessName}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{req.ruc}</Typography>
                    <Typography variant="caption" color="text.secondary">{req.district}, {req.city} ({req.branchesCount} sedes)</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{req.contactName}</Typography>
                    <Typography variant="caption" color="text.secondary">{req.contactEmail}</Typography>
                  </TableCell>
                  <TableCell>{req.requestedPlanCode}</TableCell>
                  <TableCell>
                    <Chip
                      label={req.status}
                      size="small"
                      color={req.status === 'APROBADA' ? 'success' : req.status === 'RECHAZADA' ? 'error' : 'warning'}
                    />
                    {req.invitationStatus && req.status !== 'ACTIVADA' && (
                      <Typography variant="caption" display="block" color="text.secondary">{invitationFeedback(req.invitationStatus)}</Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <TextField
                      size="small"
                      placeholder="Nota interna"
                      value={notesById[req.id] ?? req.reviewNotes ?? ''}
                      onChange={(e) => setNotesById((prev) => ({ ...prev, [req.id]: e.target.value }))}
                      sx={{ minWidth: 160 }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={1} justifyContent="flex-end">
                      {!req.approvedOrganizationId && (
                        <>
                          <Button size="small" variant="outlined" onClick={() => handleReview(req.id, 'OBSERVADA')}>Observar</Button>
                          <Button size="small" variant="outlined" onClick={() => openVerification(req)}>Verificación SUNAT</Button>
                          <Button size="small" variant="contained" onClick={() => handleApproveAndProvision(req.id)}
                            disabled={req.fiscalStatus !== 'ACTIVO' || req.fiscalCondition !== 'HABIDO' || !req.verifiedContactAt || !req.verifiedBusinessName || !req.representativeEvidence}>
                            Aprobar y crear
                          </Button>
                          <Button size="small" color="error" onClick={() => handleReview(req.id, 'RECHAZADA')}>Rechazar</Button>
                        </>
                      )}
                      {req.status === 'APROBADA' && (
                        <Chip label={'Provisionada'} size="small" color="success" />
                      )}
                    </Stack>
                    {req.approvedOrganizationId && req.status !== 'ACTIVADA' && (
                      <Button size="small" onClick={() => handleInvite(req.id)}>Reenviar invitación</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {!requests.length && (
                <TableRow>
                  <TableCell colSpan={8} align="center">No hay solicitudes registradas con el filtro actual.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {verification && (
        <Dialog open onClose={() => !savingVerification && !checkingRuc && setVerification(null)} fullWidth maxWidth="sm">
          <form onSubmit={saveVerification}>
            <DialogTitle>Verificar solicitud de empresa</DialogTitle>
            <DialogContent sx={{ display: 'grid', gap: 2, pt: '12px !important' }}>
              {verificationError && <Alert severity="error">{verificationError}</Alert>}
              <Button variant="outlined" disabled={checkingRuc || savingVerification} onClick={checkRuc}>
                {checkingRuc ? 'Consultando RUC…' : 'Consultar RUC'}
              </Button>
              <Typography variant="caption">La consulta utiliza la cuota del proveedor. Después debes revisar la representación y el contacto antes de aprobar la empresa.</Typography>
              {fiscalResult && <Alert severity="info">
                {fiscalResult.businessName} · {fiscalResult.fiscalStatus} · {fiscalResult.fiscalCondition}
                {fiscalResult.checkedAt && <Typography variant="caption" display="block">
                  Consulta registrada {new Date(fiscalResult.checkedAt).toLocaleString('es-PE', { timeZone: 'America/Lima' })} · Lima
                </Typography>}
              </Alert>}
              <Button href={config.sunatRucHelpUrl} target="_blank" rel="noreferrer">
                Consultar RUC {verification.ruc} en SUNAT
              </Button>
              <TextField select label="Estado del RUC" value={verification.fiscalStatus}
                onChange={(event) => setVerification({ ...verification, fiscalStatus: event.target.value })}>
                <MenuItem value="ACTIVO">Activo</MenuItem><MenuItem value="OBSERVADO">Observado</MenuItem>
              </TextField>
              <TextField select label="Condición del domicilio" value={verification.fiscalCondition}
                onChange={(event) => setVerification({ ...verification, fiscalCondition: event.target.value })}>
                <MenuItem value="HABIDO">Habido</MenuItem><MenuItem value="OBSERVADO">Observado</MenuItem>
              </TextField>
              <TextField required label="Razón social en SUNAT" value={verification.verifiedBusinessName}
                slotProps={{ htmlInput: { maxLength: 200 } }}
                onChange={(event) => setVerification({ ...verification, verifiedBusinessName: event.target.value })} />
              <TextField required label="Referencia de la evidencia de representación" value={verification.representativeEvidence}
                slotProps={{ htmlInput: { maxLength: 240 } }}
                onChange={(event) => setVerification({ ...verification, representativeEvidence: event.target.value })} />
              <FormControlLabel label="Confirmé el control del correo registrado"
                control={<Checkbox checked={verification.contactConfirmed} onChange={(event) =>
                  setVerification({ ...verification, contactConfirmed: event.target.checked })} />} />
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setVerification(null)} disabled={savingVerification || checkingRuc}>Cancelar</Button>
              <Button type="submit" variant="contained" disabled={savingVerification || checkingRuc}>Guardar revisión</Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </Box>
  );
}
