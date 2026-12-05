import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';

import { Icon } from '../../components/common/Icons.jsx';
import { emailChangeError, validateNewEmail } from './emailChangeValidation.js';

export default function ProfileEmailChange({ email, token, logout }) {
  const { confirmEmailChange, requestEmailChange } = useApplicationServices().profileMedia;

  const [emailOpen, setEmailOpen] = useState(false);
  const [emailForm, setEmailForm] = useState({ newEmail: '', password: '', code: '' });
  const [challenge, setChallenge] = useState(null);
  const [emailBusy, setEmailBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const request = useRef(null);
  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);

  const cancelEmail = () => {
    if (request.current) return;
    setEmailOpen(false);
    setChallenge(null);
    setEmailForm({ newEmail: '', password: '', code: '' });
    setError('');
    setNotice('');
  };

  const submitEmail = async event => {
    event.preventDefault();
    if (request.current) return;
    const validation = challenge ? null : validateNewEmail(emailForm.newEmail, email);
    if (validation?.error) {
      setError(validation.error);
      setEmailForm(current => ({ ...current, password: '' }));
      return;
    }
    if (!challenge && !emailForm.password.length) {
      setError('Ingresa tu contraseña actual.');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setError('');
    setNotice('');
    setEmailBusy(true);
    try {
      if (challenge) {
        await confirmEmailChange(challenge.challengeId, emailForm.code.trim(), token, controller.signal);
        if (controller.signal.aborted) return;
        setEmailForm({ newEmail: '', password: '', code: '' });
        setChallenge(null);
        setEmailOpen(false);
        logout(token);
      } else {
        const result = await requestEmailChange({ newEmail: validation.email, password: emailForm.password }, token, controller.signal);
        if (controller.signal.aborted) return;
        if (!result?.challengeId) throw new Error('No se confirmó una verificación.');
        setChallenge(result);
        setEmailForm({ newEmail: validation.email, password: '', code: '' });
        setNotice(result.deliveryState === 'UNKNOWN'
          ? 'El envío aún no se confirma. Si recibes el código, puedes ingresarlo. Espera a que venza para solicitar otro.'
          : 'Solicitamos el envío del código. Revisa tu bandeja de entrada y el correo no deseado.');
      }
    } catch (failure) {
      if (controller.signal.aborted) return;
      setEmailForm(current => ({ ...current, password: '', code: '' }));
      setError(emailChangeError(failure, Boolean(challenge)));
    } finally {
      if (request.current === controller) {
        request.current = null;
        setEmailBusy(false);
      }
    }
  };


  return <Stack sx={{ gap: 2.5 }}>
    <Box><Typography variant="h6" component="h2" sx={{ color: 'primary.main', fontWeight: 800, mb: 1 }}>Correo de acceso</Typography>
    <Typography sx={{ overflowWrap: 'anywhere' }}>{email || 'Sin correo registrado'}</Typography>
    <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: '65ch' }}>El nuevo correo reemplaza al actual después de verificar tu identidad y el código recibido.</Typography></Box>
    <Button variant="outlined" disabled={emailBusy} aria-expanded={emailOpen} aria-controls="profile-email-change" onClick={() => emailOpen ? cancelEmail() : setEmailOpen(true)} sx={{ alignSelf: 'flex-start' }}>Cambiar correo</Button>
    <Dialog open={emailOpen} onClose={emailBusy ? undefined : cancelEmail} fullWidth maxWidth="sm" aria-labelledby="email-change-title">
      <DialogTitle id="email-change-title">{challenge ? 'Verifica tu nuevo correo' : 'Cambiar correo de acceso'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
        {notice && <Alert severity={challenge?.deliveryState === 'UNKNOWN' ? 'warning' : 'info'} sx={{ mb: 2 }}>{notice}</Alert>}
      <Box component="form" id="profile-email-change" onSubmit={submitEmail} sx={{ pt: 1 }}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3, maxWidth: '65ch', overflowWrap: 'anywhere' }}>{challenge ? `Ingresa el código para ${emailForm.newEmail}. ${challenge.expiresInMinutes ? `Caduca en ${challenge.expiresInMinutes} minutos.` : ''}` : 'Para proteger tu cuenta, confirma tu contraseña y verifica el código que enviaremos al nuevo correo. Al finalizar tendrás que iniciar sesión nuevamente.'}</Typography>
        <Stack sx={{ gap: 2.5, maxWidth: 540 }}>
          {challenge ? <TextField disabled={emailBusy} required fullWidth label="Código de verificación" value={emailForm.code} autoComplete="one-time-code" slotProps={{ htmlInput: { inputMode: 'numeric', pattern: '[0-9]{6}', maxLength: 6 } }} onChange={event => setEmailForm(current => ({ ...current, code: event.target.value.replace(/\D/g, '') }))} /> : <>
            <TextField disabled={emailBusy} required fullWidth type="text" autoComplete="off" label="Nuevo correo electrónico" value={emailForm.newEmail} slotProps={{ htmlInput: { maxLength: 150, inputMode: 'email' } }} onChange={event => setEmailForm(current => ({ ...current, newEmail: event.target.value }))} />
            <TextField disabled={emailBusy} required fullWidth type="password" autoComplete="current-password" label="Contraseña actual" value={emailForm.password} onChange={event => setEmailForm(current => ({ ...current, password: event.target.value }))} />
          </>}
          {challenge && <Button disabled={emailBusy} sx={{ alignSelf: 'flex-start', minHeight: 40 }} onClick={() => { setChallenge(null); setEmailForm(current => ({ ...current, code: '', password: '' })); setNotice(''); setError(''); }}>Usar otro correo o reenviar</Button>}
        </Stack>
      </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 3, gap: 1.5, flexDirection: { xs: 'column-reverse', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, '& > .MuiButton-root': { m: 0, minHeight: 40 } }}>
        <Button variant="outlined" onClick={cancelEmail} disabled={emailBusy}>Cancelar</Button>
        <Button type="submit" form="profile-email-change" variant="contained" startIcon={<Icon name={challenge ? 'check-circle' : 'send'} />} disabled={emailBusy}>{emailBusy ? 'Procesando…' : challenge ? 'Verificar y cambiar correo' : 'Enviar código'}</Button>
      </DialogActions>
    </Dialog>

  </Stack>;
}
