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
  const [error, setError] = useState('');
  const intent = useRef(null);
  const current = useRef(true);
  useEffect(() => { current.current = true; return () => { current.current = false; }; }, [token, request.id]);
  async function approve() {
    if (busy || !authorized || !canCreateCompany(user)) return;
    intent.current ||= { requestId:crypto.randomUUID(), contactAuthorized:true };
    setBusy(true); setError('');
    try {
      const result = await approveCompanyRequestApi(token, request.id, true, intent.current);
      if (current.current) onApproved(result);
    } catch (failure) { if (current.current) setError(failure.message); }
    finally { if (current.current) setBusy(false); }
  }
  return <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="company-approval-title">
    <DialogTitle id="company-approval-title">Aprobar y crear empresa</DialogTitle>
    <DialogContent><Stack sx={{gap:2,pt:1}}>
      <Typography variant="h6" sx={{overflowWrap:'anywhere'}}>{request.commercialName || request.businessName}</Typography>
      <Typography>RUC {request.ruc}</Typography>
      <Typography variant="body2" sx={{overflowWrap:'anywhere'}}>Contacto: {request.contactName} · {request.contactEmail}</Typography>
      <Alert severity="info">Comprobaremos que el RUC esté ACTIVO y HABIDO. La consulta fiscal no demuestra la representación del contacto.</Alert>
      <FormControlLabel control={<Checkbox checked={authorized} disabled={busy || Boolean(intent.current)} onChange={e=>setAuthorized(e.target.checked)}/>} label="Autorizo a este contacto a administrar esta empresa"/>
      <Typography variant="body2" color="text.secondary">El contacto recibirá un enlace para aceptar las condiciones y crear su contraseña. La operación permanecerá pendiente hasta su activación.</Typography>
      {error && <Alert severity="error">{error}</Alert>}
    </Stack></DialogContent>
    <DialogActions sx={{p:3,gap:1,flexWrap:'wrap'}}><Button onClick={onClose} disabled={busy}>Cancelar</Button><Button variant="contained" onClick={approve} disabled={busy || !authorized || !canCreateCompany(user)}>{busy ? 'Comprobando…' : intent.current && error ? 'Reintentar operación' : 'Aprobar y crear'}</Button></DialogActions>
  </Dialog>;
}
