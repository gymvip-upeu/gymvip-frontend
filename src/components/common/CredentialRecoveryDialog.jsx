import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack, TextField } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext';
import { httpClient } from '../../api/httpClient';

export default function CredentialRecoveryDialog({ target, onClose }) {
  const { token } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const controller = useRef(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; controller.current?.abort(); }; }, []);
  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const password = String(fields.get('password') || '');
    const reason = String(fields.get('reason') || '').trim();
    event.currentTarget.elements.password.value = '';
    setBusy(true); setError('');
    controller.current = new AbortController();
    try {
      const query = new URLSearchParams();
      if(target.organizationId) query.set('organizationId',target.organizationId);
      if(target.branchId) query.set('branchId',target.branchId);
      const response = await httpClient(`/api/v1/security/${target.kind === 'member' ? 'members' : 'accounts'}/${encodeURIComponent(target.id)}/recovery${query.size ? '?' + query : ''}`, {
        method: 'POST', body: JSON.stringify({ password, reason }), signal: controller.current.signal,
      }, token);
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'No se pudo solicitar la recuperación. Revisa tus permisos y vuelve a intentarlo.');
      if (mounted.current) setSuccess(body.message || 'Enlace enviado al correo de la persona.');
    } catch (failure) { if (mounted.current && failure.name !== 'AbortError') setError(failure.message); }
    finally { if (mounted.current) setBusy(false); }
  };
  return <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="credential-recovery-title">
    <form onSubmit={submit}>
      <DialogTitle id="credential-recovery-title">Ayudar a recuperar el acceso</DialogTitle>
      <DialogContent><Stack spacing={3} sx={{ pt: 1 }}>
        <DialogContentText>Se enviará un enlace de un solo uso al correo registrado de {target.label}. La persona creará su propia contraseña. La solicitud quedará en el historial de seguridad.</DialogContentText>
        {error && <Alert severity="error">{error}</Alert>}
        {success ? <Alert severity="success">{success}</Alert> : <>
          <TextField name="reason" label="Motivo de la solicitud" required multiline minRows={2} slotProps={{ htmlInput: { minLength: 8, maxLength: 800 } }} disabled={busy} autoFocus />
          <TextField name="password" label="Tu contraseña actual" type="password" autoComplete="current-password" required disabled={busy} slotProps={{ htmlInput: { maxLength: 200 } }} helperText="Confirma tu identidad para autorizar esta acción." />
        </>}
      </Stack></DialogContent>
      <DialogActions sx={{ p: 3 }}><Button onClick={onClose} disabled={busy}>{success ? 'Cerrar' : 'Cancelar'}</Button>
        {!success && <Button type="submit" variant="contained" disabled={busy}>{busy ? 'Enviando…' : 'Enviar enlace'}</Button>}
      </DialogActions>
    </form>
  </Dialog>;
}
