import React, { useState } from 'react';
import { Alert, Avatar, Box, Button, Chip, Collapse, Stack, TextField, Typography } from '@mui/material';
import { uploadAvatar, requestEmailChange, confirmEmailChange } from '../../api/profileMediaApi';
import ProfileImage from './ProfileImage';

export default function ProfileIdentity({ profile, person, fullName, initials, roles, roleLabels, token, editable, logout, onProfileChange, onAvatarSaved }) {
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarRevision, setAvatarRevision] = useState(0);
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailForm, setEmailForm] = useState({ newEmail: '', password: '', code: '' });
  const [challenge, setChallenge] = useState(null);
  const [emailBusy, setEmailBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const email = editable ? profile?.email : person?.email;
  const avatarUrl = editable ? profile?.avatarUrl : person?.avatarUrl;

  const changeAvatar = async file => {
    if (!file || avatarBusy) return;
    setAvatarBusy(true); setError(''); setNotice('');
    try {
      const result = await uploadAvatar(file, token);
      onProfileChange(current => ({ ...current, avatarUrl: result.avatarUrl }));
      onAvatarSaved?.(result.avatarUrl);
      setAvatarRevision(value => value + 1);
      setNotice('Tu foto de perfil fue actualizada.');
    } catch (err) { setError(err.message || 'No se pudo actualizar tu foto.'); }
    finally { setAvatarBusy(false); }
  };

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

  return <Stack spacing={3}>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 3, sm: 4 }} alignItems={{ sm: 'center' }}>
      <Stack alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1.5} sx={{ flexShrink: 0 }}>
        <Avatar sx={{ width: 104, height: 104, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: 32, fontWeight: 750 }}>
          {avatarUrl ? <ProfileImage key={avatarRevision} src={avatarUrl} token={token} alt={`Foto de ${fullName}`} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials}
        </Avatar>
        {editable && <Button component="label" variant="outlined" size="small" disabled={avatarBusy}>{avatarBusy ? 'Subiendo…' : avatarUrl ? 'Cambiar foto' : 'Añadir foto'}<input hidden type="file" accept="image/jpeg,image/png" disabled={avatarBusy} onChange={event => { changeAvatar(event.target.files?.[0]); event.target.value = ''; }} /></Button>}
        {editable && <Typography variant="caption" color="text.secondary">JPG o PNG · Hasta 2 MB</Typography>}
      </Stack>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="h4" component="h2" fontWeight={750} sx={{ overflowWrap: 'anywhere' }}>{fullName}</Typography>
        <Stack direction="row" useFlexGap gap={1} mt={2} flexWrap="wrap">
          {roles.map(role => <Chip key={role} label={roleLabels[role] || role} variant="outlined" color="primary" size="small" />)}
          <Chip label={person?.status || profile?.status || 'ACTIVO'} color="success" variant="outlined" size="small" />
        </Stack>
        <Box sx={{ mt: 3, pt: 2.5, borderTop: 1, borderColor: 'divider' }}>
          <Typography variant="body2" color="text.secondary" mb={0.5}>Correo de acceso</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }}>
            <Typography sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>{email || 'Sin correo registrado'}</Typography>
            {editable && <Button size="small" disabled={emailBusy} aria-expanded={emailOpen} aria-controls="profile-email-change" onClick={() => emailOpen ? cancelEmail() : setEmailOpen(true)} sx={{ flexShrink: 0 }}>{emailOpen ? 'Cancelar cambio' : 'Cambiar correo'}</Button>}
          </Stack>
        </Box>
      </Box>
    </Stack>
    {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
    {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
    <Collapse in={emailOpen} unmountOnExit>
      <Box component="form" id="profile-email-change" onSubmit={submitEmail} sx={{ borderTop: 1, borderColor: 'divider', pt: 3 }}>
        <Typography variant="h6" mb={1}>{challenge ? 'Verifica tu nuevo correo' : 'Actualiza tu correo de acceso'}</Typography>
        <Typography variant="body2" color="text.secondary" mb={3} maxWidth="65ch">{challenge ? `Ingresa el código enviado a ${emailForm.newEmail}. ${challenge.expiresInMinutes ? `Caduca en ${challenge.expiresInMinutes} minutos.` : ''}` : 'Para proteger tu cuenta, confirma tu contraseña y verifica el código que enviaremos al nuevo correo. Al finalizar tendrás que iniciar sesión nuevamente.'}</Typography>
        <Stack spacing={2.5} maxWidth={540}>
          {challenge ? <TextField disabled={emailBusy} required fullWidth label="Código de verificación" value={emailForm.code} autoComplete="one-time-code" slotProps={{ htmlInput: { inputMode: 'numeric', pattern: '[0-9]{6}', maxLength: 6 } }} onChange={event => setEmailForm(current => ({ ...current, code: event.target.value.replace(/\D/g, '') }))} /> : <>
            <TextField disabled={emailBusy} required fullWidth type="email" autoComplete="email" label="Nuevo correo electrónico" value={emailForm.newEmail} slotProps={{ htmlInput: { maxLength: 150 } }} onChange={event => setEmailForm(current => ({ ...current, newEmail: event.target.value }))} />
            <TextField disabled={emailBusy} required fullWidth type="password" autoComplete="current-password" label="Contraseña actual" value={emailForm.password} onChange={event => setEmailForm(current => ({ ...current, password: event.target.value }))} />
          </>}
          <Stack direction="row" gap={1.5} flexWrap="wrap"><Button type="submit" variant="contained" disabled={emailBusy}>{emailBusy ? 'Procesando…' : challenge ? 'Verificar y cambiar correo' : 'Enviar código de verificación'}</Button>{challenge && <Button disabled={emailBusy} onClick={() => { setChallenge(null); setEmailForm(current => ({ ...current, code: '', password: '' })); setNotice(''); }}>Usar otro correo o reenviar</Button>}</Stack>
        </Stack>
      </Box>
    </Collapse>
  </Stack>;
}
