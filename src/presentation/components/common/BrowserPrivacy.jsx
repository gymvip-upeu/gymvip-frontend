import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, Switch, Typography } from '@mui/material';
import { CONSENT_EVENT } from '../../../domain/model/browserConsent.js';


export default function BrowserPrivacy({ floating = true }) {
  const { readBrowserConsent, saveBrowserConsent, requestBrowserNotifications } = useApplicationServices().browser;
  const { syncSentryConsent } = useApplicationServices().telemetry;

  const [consent, setConsent] = useState(readBrowserConsent);
  const [open, setOpen] = useState(false);
  const [telemetry, setTelemetry] = useState(() => readBrowserConsent()?.telemetry || false);
  const [notice, setNotice] = useState('');
  const reopen = useRef(null);
  const configure = useRef(null);
  const focusAfterSave = useRef(false);
  const focusWorkspace = useRef(false);
  const restoreFocus = useCallback(() => {
    if (focusWorkspace.current && !floating) {
      const main = document.querySelector('main');
      if (main) {
        if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
        main.focus({ preventScroll: true });
        return;
      }
    }
    (consent ? reopen : configure).current?.focus({ preventScroll: true });
  }, [consent, floating]);

  useEffect(() => {
    if (focusAfterSave.current && consent && !open) {
      restoreFocus();
      focusAfterSave.current = false;
    }
  }, [consent, open, restoreFocus]);

  const showSettings = () => {
    focusWorkspace.current = false;
    setTelemetry(consent?.telemetry || false);
    setOpen(true);
  };

  useEffect(() => {
    const sync = () => {
      const current = readBrowserConsent();
      setConsent(current);
      setTelemetry(current?.telemetry || false);
      syncSentryConsent();
    };
    window.addEventListener(CONSENT_EVENT, sync);
    window.addEventListener('storage', sync);
    syncSentryConsent();
    return () => {
      window.removeEventListener(CONSENT_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const save = (enabled) => {
    focusWorkspace.current = !floating && !consent;
    focusAfterSave.current = true;
    const next = saveBrowserConsent(enabled);
    setConsent(next);
    setTelemetry(enabled);
    setOpen(false);
  };
  const askNotifications = async () => {
    const result = await requestBrowserNotifications();
    setNotice({
      granted: 'Permiso del navegador concedido. Puedes revocarlo desde la configuración del sitio.',
      denied: 'Las notificaciones están bloqueadas en el navegador. Puedes cambiarlo en la configuración del sitio.',
      unsupported: 'Este navegador o conexión no permite solicitar notificaciones.',
      default: 'Puedes decidir más adelante. Los avisos de la aplicación siguen disponibles.',
    }[result] || 'Los avisos de la aplicación siguen disponibles.');
  };

  return (
    <>
      {!consent ? <Box component="section" aria-label="Preferencias de privacidad" sx={{
        position: 'sticky', bottom: 0, zIndex: 1200, bgcolor: 'background.paper',
        borderTop: 1, borderColor: 'divider', p: 1.5, maxHeight: '25dvh', overflowY: 'auto',
      }}>
        <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 1, alignItems: { md: 'center' }, justifyContent: 'space-between' }}>
          <Typography variant="body2">Usamos almacenamiento para tu sesión y preferencias. Puedes permitir la telemetría opcional.</Typography>
          <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', flexShrink: 0 }}>
            <Button variant="outlined" onClick={() => save(false)}>Rechazar opcionales</Button>
            <Button variant="outlined" onClick={() => save(true)}>Aceptar opcionales</Button>
            <Button ref={configure} variant="outlined" onClick={showSettings}>Configurar</Button>
          </Stack>
        </Stack>
      </Box> : <Box component="footer" aria-label="Preferencias de privacidad" sx={{ position: floating ? 'fixed' : 'relative', bottom: floating ? 'max(8px, env(safe-area-inset-bottom))' : undefined, right: floating ? 12 : undefined, mx: floating ? 0 : 1.5, my: floating ? 0 : 1, zIndex: 1200, display: 'flex', justifyContent: 'flex-end' }}>
        <Button ref={reopen} size="small" variant="outlined" sx={{ bgcolor: 'background.paper' }} onClick={showSettings}>Privacidad y permisos</Button>
      </Box>}
      <Dialog open={open} onClose={() => setOpen(false)} slotProps={{ transition: { onExited: restoreFocus } }} maxWidth="sm" fullWidth aria-labelledby="browser-privacy-title">
        <DialogTitle id="browser-privacy-title">Cookies, almacenamiento y permisos</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography>Usamos almacenamiento necesario para tu sesión y preferencias. Puedes permitir o rechazar la telemetría opcional de errores, rendimiento y reproducción de sesión. Tu elección se puede cambiar aquí.</Typography>
            <Typography variant="body2">La telemetría opcional permanece desactivada hasta que la aceptes. Las sesiones de reproducción ocultan textos, imágenes y campos.</Typography>
            <FormControlLabel control={<Switch checked disabled />} label="Sesión y preferencias necesarias" />
            <FormControlLabel control={<Switch checked={telemetry} onChange={event => setTelemetry(event.target.checked)} />} label="Telemetría y reproducción enmascarada (opcional)" />
            <Button variant="outlined" onClick={askNotifications}>Solicitar permiso de notificaciones</Button>
            <Typography variant="body2">El permiso del navegador es independiente de las cookies. La entrega push también requiere que el servicio esté configurado.</Typography>
            {notice && <Alert severity="info">{notice}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap', gap: 1, p: 2 }}>
          <Button variant="outlined" onClick={() => save(false)}>Rechazar opcionales</Button>
          <Button variant="outlined" onClick={() => save(true)}>Aceptar opcionales</Button>
          <Button variant="contained" onClick={() => save(telemetry)}>Guardar selección</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
