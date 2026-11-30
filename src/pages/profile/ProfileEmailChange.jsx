import React, { useState } from 'react';
import { Alert, Box, Button, Collapse, Stack, TextField, Typography } from '@mui/material';
import { requestEmailChange, confirmEmailChange } from '../../api/profileMediaApi';

export default function ProfileEmailChange({ email, token, logout }) {
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailForm, setEmailForm] = useState({ newEmail: '', password: '', code: '' });
  const [challenge, setChallenge] = useState(null);
  const [emailBusy, setEmailBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const cancelEmail = () => {
    if (emailBusy) return;
    setEmailOpen(false); setChallenge(null); setEmailForm({ newEmail: '', password: '', code: '' }); setError('');
  };

  const submitEmail = async event => {
    event.preventDefault();
    if (emailBusy) return;
    setError(''); setNotice(''); setEmailBusy(true);
    try {
      if (challenge) {
        await confirmEmailChange(challenge.challengeId, emailForm.code.trim(), token);
        setEmailForm({ newEmail: '', password: '', code: '' }); setChallenge(null); setEmailOpen(false);
        setNotice('Correo actualizado. Inicia sesión nuevamente con tu nuevo correo.');
        logout();
      } else {
        if (emailForm.newEmail.trim().toLowerCase() === email?.toLowerCase()) throw new Error('Escribe un correo diferente al actual.');
        const result = await requestEmailChange({ newEmail: emailForm.newEmail.trim(), password: emailForm.password }, token);
        if (!result?.challengeId) throw new Error('No se pudo iniciar la verificación. Inténtalo nuevamente.');
        setChallenge(result);
        setEmailForm(current => ({ ...current, password: '', code: '' }));
        setNotice(`Enviamos un código de verificación a ${emailForm.newEmail.trim()}. Revisa también la carpeta de correo no deseado.`);
      }
    } catch (err) {
      setEmailForm(current => ({ ...current, password: '', code: '' }));
      setError(err.message || 'No se pudo cambiar el correo. Inténtalo nuevamente.');
    }
    finally { setEmailBusy(false); }
  };


  return <Stack sx={{ gap: 2.5 }}>
    <Box><Typography variant="h6" component="h2" sx={{ color: 'primary.main', fontWeight: 800, mb: 1 }}>Correo de acceso</Typography>
    <Typography sx={{ overflowWrap: 'anywhere' }}>{email || 'Sin correo registrado'}</Typography>
    <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: '65ch' }}>El nuevo correo reemplaza al actual después de verificar tu identidad y el código recibido.</Typography></Box>
    <Button variant="outlined" disabled={emailBusy} aria-expanded={emailOpen} aria-controls="profile-email-change" onClick={() => emailOpen ? cancelEmail() : setEmailOpen(true)} sx={{ alignSelf: 'flex-start' }}>{emailOpen ? 'Cancelar cambio' : 'Cambiar correo'}</Button>
    {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
    {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
    <Collapse in={emailOpen} unmountOnExit>
      <Box component="form" id="profile-email-change" onSubmit={submitEmail} sx={{ borderTop: 1, borderColor: 'divider', pt: 3 }}>
        <Typography variant="h6" sx={{ mb: 1 }}>{challenge ? 'Verifica tu nuevo correo' : 'Actualiza tu correo de acceso'}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3, maxWidth: '65ch' }}>{challenge ? `Ingresa el código enviado a ${emailForm.newEmail}. ${challenge.expiresInMinutes ? `Caduca en ${challenge.expiresInMinutes} minutos.` : ''}` : 'Para proteger tu cuenta, confirma tu contraseña y verifica el código que enviaremos al nuevo correo. Al finalizar tendrás que iniciar sesión nuevamente.'}</Typography>
        <Stack sx={{ gap: 2.5, maxWidth: 540 }}>
          {challenge ? <TextField disabled={emailBusy} required fullWidth label="Código de verificación" value={emailForm.code} autoComplete="one-time-code" slotProps={{ htmlInput: { inputMode: 'numeric', pattern: '[0-9]{6}', maxLength: 6 } }} onChange={event => setEmailForm(current => ({ ...current, code: event.target.value.replace(/\D/g, '') }))} /> : <>
            <TextField disabled={emailBusy} required fullWidth type="email" autoComplete="email" label="Nuevo correo electrónico" value={emailForm.newEmail} slotProps={{ htmlInput: { maxLength: 150 } }} onChange={event => setEmailForm(current => ({ ...current, newEmail: event.target.value }))} />
            <TextField disabled={emailBusy} required fullWidth type="password" autoComplete="current-password" label="Contraseña actual" value={emailForm.password} onChange={event => setEmailForm(current => ({ ...current, password: event.target.value }))} />
          </>}
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, flexWrap: 'wrap' }}><Button type="submit" variant="contained" disabled={emailBusy}>{emailBusy ? 'Procesando…' : challenge ? 'Verificar y cambiar correo' : 'Enviar código de verificación'}</Button>{challenge && <Button disabled={emailBusy} onClick={() => { setChallenge(null); setEmailForm(current => ({ ...current, code: '', password: '' })); setNotice(''); }}>Usar otro correo o reenviar</Button>}</Stack>
        </Stack>
      </Box>
    </Collapse>

  </Stack>;
}
