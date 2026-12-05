import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { canCreateCompany } from '../../../domain/model/companyOnboarding.js';

export default function CompanyApprovalDialog({ request, onClose, onApproved }) {
  const { token, user } = useAuth();
  const { approveCompanyRequestApi } = useApplicationServices().saasPlatform;
  const [authorized, setAuthorized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const intent = useRef(null);
  const sending = useRef(false);
  const current = useRef(true);
  useEffect(() => { current.current = true; return () => { current.current = false; }; }, [token, request.id]);
  async function approve() {
    if (sending.current || !authorized || !canCreateCompany(user) || (error && !error.retrySameCommand)) return;
    intent.current ||= { requestId:crypto.randomUUID(), contactAuthorized:true };
    sending.current = true;
    setBusy(true); setError(null);
    try {
      const result = await approveCompanyRequestApi(token, request.id, true, intent.current);
      if (current.current) onApproved(result);
    } catch (failure) { if (current.current) setError(failure); }
    finally {
      sending.current = false;
      if (current.current) setBusy(false);
    }
  }
  return <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="company-approval-title">
    <DialogTitle id="company-approval-title">Aprobar y crear empresa</DialogTitle>
    <DialogContent dividers><Stack sx={{gap:2}}>
      <Typography variant="h6" sx={{overflowWrap:'anywhere'}}>{request.commercialName || request.businessName}</Typography>
      <Typography>RUC {request.ruc}</Typography>
      <Typography variant="body2" sx={{overflowWrap:'anywhere'}}>Contacto: {request.contactName} · {request.contactEmail}</Typography>
      <Alert severity="info">Comprobaremos que el RUC esté ACTIVO y HABIDO. La consulta fiscal no demuestra la representación del contacto.</Alert>
      <FormControlLabel control={<Checkbox checked={authorized} disabled={busy || Boolean(intent.current)} onChange={e=>setAuthorized(e.target.checked)}/>} label="Autorizo a este contacto a administrar esta empresa"/>
      <Typography variant="body2" color="text.secondary">El contacto recibirá un enlace para aceptar las condiciones y crear su contraseña. La operación permanecerá pendiente hasta su activación.</Typography>
      {error && <Alert severity="error">{error.message}</Alert>}
      {error?.retrySameCommand && <Typography variant="body2" color="text.secondary">El reintento conserva la referencia y los datos de esta aprobación.</Typography>}
    </Stack></DialogContent>
    <DialogActions disableSpacing sx={{ px:{xs:2,sm:3}, py:2, gap:1.5, flexWrap:'wrap' }}>
      <Button onClick={onClose} disabled={busy} sx={{ minHeight:44 }}>{error ? 'Cerrar' : 'Cancelar'}</Button>
      {(!error || error.retrySameCommand) && <Button variant="contained" onClick={approve} disabled={busy || !authorized || !canCreateCompany(user)} sx={{ minHeight:44 }}>{busy ? 'Comprobando…' : error ? 'Reintentar operación' : 'Aprobar y crear'}</Button>}
    </DialogActions>
  </Dialog>;
}
