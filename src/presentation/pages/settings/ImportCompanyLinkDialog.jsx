import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';

const linkedStatuses = {
  READY: 'La empresa está activa. Continúa el lote con el archivo original y vuelve a validar antes de confirmar.',
  WAITING_ACTIVATION: 'Afiliación asociada. Espera que el representante active su cuenta y actualiza este estado.',
};
const approvedStatuses = new Set(['APROBADA', 'INVITACION_ENVIADA', 'ACTIVADA']);
const canLinkStatus = status => status === 'UNLINKED' || status === 'LEGACY_RUC';

function matchesDeclaration(request, declaration) {
  return declaration.ruc && declaration.contactEmail && request.id && request.approvedOrganizationId && request.contactAuthorized === true
    && approvedStatuses.has(request.status) && request.ruc === declaration.ruc
    && request.contactEmail?.trim().toLowerCase() === declaration.contactEmail?.trim().toLowerCase();
}

export default function ImportCompanyLinkDialog({ batchId, companyCode, token, onClose }) {
  const { dataImport, saasPlatform } = useApplicationServices();
  const [attempt, setAttempt] = useState(0);
  const [detail, setDetail] = useState(null);
  const [requests, setRequests] = useState([]);
  const [selection, setSelection] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const mutation = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const declaration = await dataImport.getImportCompanyLink(batchId, companyCode, token, signal);
        if (signal.aborted) return;
        setDetail(declaration);
        if (!canLinkStatus(declaration.status) || declaration.busy) return;
        const rows = await saasPlatform.listCompanyRequestsApi(token, '', signal);
        if (signal.aborted) return;
        if (!Array.isArray(rows)) throw new Error('No se pudo consultar la lista de afiliaciones.');
        setRequests(rows.filter(request => matchesDeclaration(request, declaration)));
      } catch (failure) {
        if (!signal.aborted) setError(failure.message);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [attempt, batchId, companyCode, dataImport, saasPlatform, token]);

  useEffect(() => () => mutation.current?.abort(), []);

  function refresh() {
    setError('');
    setLoading(true);
    setSelection('');
    setRequests([]);
    setAttempt(value => value + 1);
  }

  async function link() {
    if (mutation.current || loading || detail?.busy || !canLinkStatus(detail?.status) || !requests.some(request => request.id === selection)) return;
    const controller = new AbortController();
    mutation.current = controller;
    setSaving(true);
    setError('');
    try {
      const result = await dataImport.linkImportCompany(batchId, companyCode, selection, token, controller.signal);
      if (controller.signal.aborted) return;
      if (!linkedStatuses[result.status] || result.companyRequestId !== selection) throw new Error('Actualiza el estado para consultar el resultado del vínculo.');
      setDetail(current => ({ ...current, ...result }));
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message);
    } finally {
      if (!controller.signal.aborted) {
        mutation.current = null;
        setSaving(false);
      }
    }
  }

  const unlinked = canLinkStatus(detail?.status);
  return <Dialog open fullWidth maxWidth="sm" onClose={saving ? undefined : onClose} aria-labelledby="import-link-title">
    <DialogTitle id="import-link-title">Afiliación del lote</DialogTitle>
    <DialogContent dividers>
      <Stack sx={{ gap: 2 }}>
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{companyCode}{detail?.ruc ? ` · RUC ${detail.ruc}` : ''}</Typography>
        {(loading || saving) && <LinearProgress aria-label={saving ? 'Asociando afiliación' : 'Consultando afiliación'} />}
        {error && <Alert severity="error">{error}</Alert>}
        {!loading && detail?.busy && <Alert severity="info">Hay una confirmación en curso. Actualiza después de que termine.</Alert>}
        {!loading && linkedStatuses[detail?.status] && <Alert severity={detail.status === 'READY' ? 'success' : 'info'}>{linkedStatuses[detail.status]}</Alert>}
        {!loading && !error && unlinked && !detail.busy && (requests.length ?
          <TextField select fullWidth label="Afiliación aprobada" value={selection} disabled={saving} onChange={event => setSelection(event.target.value)}>
            {requests.map(request => <MenuItem key={request.id} value={request.id}>{request.businessName} · {request.trackingCode}</MenuItem>)}
          </TextField> : <Alert severity="info">Todavía no hay una afiliación aprobada con el mismo RUC y correo. Revisa la solicitud en Afiliaciones B2B y actualiza aquí.</Alert>)}
      </Stack>
    </DialogContent>
    <DialogActions sx={{ gap: 1, flexWrap: 'wrap', p: 2 }}>
      <Button onClick={onClose} disabled={saving}>Cerrar</Button>
      <Button variant="outlined" onClick={refresh} disabled={loading || saving}>Actualizar estado</Button>
      {unlinked && requests.length > 0 && <Button variant="contained" onClick={link} disabled={!selection || loading || saving || Boolean(error)}>Asociar afiliación</Button>}
    </DialogActions>
  </Dialog>;
}
