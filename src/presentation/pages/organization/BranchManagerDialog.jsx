import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';

export default function BranchManagerDialog({ branch, organizationId, token, onClose }) {
  const { readBranchManager, assignBranchManager } = useApplicationServices().operational;
  const [detail, setDetail] = useState(null);
  const [accountId, setAccountId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const request = useRef(null);

  const showResult = useCallback(result => {
    if (result.branchId !== branch.id || (organizationId && result.organizationId !== organizationId)
      || !Number.isInteger(result.revision) || !Array.isArray(result.candidates)
      || !['PENDING', 'ASSIGNED'].includes(result.status)
      || (result.status === 'ASSIGNED' && !result.manager?.accountId)) {
      throw new Error('No se pudo confirmar la asignación de esta sede. Actualiza el estado.');
    }
    setDetail(result);
    setAccountId(result.manager?.accountId ?? '');
    setNeedsRefresh(false);
  }, [branch.id, organizationId]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const result = await readBranchManager(branch.id, organizationId, token, signal);
        if (!signal.aborted) showResult(result);
      } catch (failure) {
        if (!signal.aborted) setError(failure.message);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [attempt, branch.id, organizationId, readBranchManager, showResult, token]);

  useEffect(() => () => request.current?.abort(), []);

  function refresh() {
    setLoading(true);
    setError('');
    setSaved(false);
    setAttempt(value => value + 1);
  }

  const canSave = !loading && !saving && !error && !needsRefresh && detail?.manager?.accountId !== accountId
    && detail?.candidates.some(candidate => candidate.accountId === accountId);

  async function save(event) {
    event.preventDefault();
    if (!canSave || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const result = await assignBranchManager(branch.id, organizationId, { managerAccountId: accountId, expectedRevision: detail.revision }, token, controller.signal);
      if (controller.signal.aborted) return;
      if (result.status !== 'ASSIGNED' || result.manager?.accountId !== accountId) {
        throw new Error('La respuesta no confirmó el cambio. Actualiza el estado antes de reintentar.');
      }
      showResult(result);
      setSaved(true);
    } catch (failure) {
      if (!controller.signal.aborted) {
        setNeedsRefresh(true);
        setError(failure.status === 409 ? 'La asignación o la elegibilidad cambió. Actualiza y vuelve a seleccionar el gerente.' : failure.message);
      }
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setSaving(false);
      }
    }
  }

  return <Dialog open fullWidth maxWidth="sm" onClose={saving ? undefined : onClose} aria-labelledby="branch-manager-title">
    <form onSubmit={save}>
      <DialogTitle id="branch-manager-title">Gerente de sede</DialogTitle>
      <DialogContent dividers>
        <Stack sx={{ gap: 2 }}>
          <Typography sx={{ fontWeight: 650, overflowWrap: 'anywhere' }}>{branch.name}</Typography>
          {(loading || saving) && <LinearProgress aria-label={saving ? 'Guardando gerente' : 'Consultando gerente'} />}
          {error && <Alert severity="error">{error}</Alert>}
          {saved && <Alert severity="success">Asignación guardada.</Alert>}
          {detail && !loading && <>
            <Typography variant="body2">{detail.manager ? `Gerente actual: ${detail.manager.name || detail.manager.email}` : 'Pendiente de asignación'}</Typography>
            {detail.candidates.length > 0 ? <TextField select fullWidth label="Asignar gerente" value={accountId} disabled={saving || needsRefresh}
              onChange={event => { setAccountId(event.target.value); setSaved(false); }}>
              <MenuItem value="" disabled>Selecciona un gerente</MenuItem>
              {detail.candidates.map(candidate => <MenuItem key={candidate.accountId} value={candidate.accountId} sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}>
                {candidate.name ? `${candidate.name} · ${candidate.email}` : candidate.email}
              </MenuItem>)}
            </TextField> : <Alert severity="info">En Personal y Roles, elige esta como sede principal de una cuenta activa con el rol Gerente de sede. Luego actualiza la lista.</Alert>}
          </>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1, p: 2 }}>
        <Button disabled={saving} onClick={onClose}>Cerrar</Button>
        <Button variant="outlined" disabled={loading || saving} onClick={refresh}>Actualizar</Button>
        <Button type="submit" variant="contained" disabled={!canSave}>Guardar asignación</Button>
      </DialogActions>
    </form>
  </Dialog>;
}
