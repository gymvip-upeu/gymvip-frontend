import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useState } from 'react';
import { Alert, Avatar, Box, Button, Chip, Stack, Typography } from '@mui/material';

import ProfileImage from './ProfileImage.jsx';

export default function ProfileIdentity({ profile, person, fullName, initials, roles, roleLabels, token, editable, onProfileChange, onAvatarSaved }) {
  const { uploadAvatar } = useApplicationServices().profileMedia;

  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarRevision, setAvatarRevision] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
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
        <Stack direction="row" sx={{ gap: 1, mt: 2, flexWrap: 'wrap' }}>
          {roles.map(role => <Chip key={role} label={roleLabels[role] || role} variant="outlined" color="primary" size="small" />)}
          <Chip label={person?.status || profile?.status || 'ACTIVO'} color="success" variant="outlined" size="small" />
        </Stack>

      </Box>
    </Stack>
    {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
    {notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
  </Stack>;
}
