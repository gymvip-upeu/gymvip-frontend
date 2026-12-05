import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Checkbox, FormControlLabel, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';

import { isSuperAdminAccount } from '../../../domain/policy/permissionsService.js';


const labels = { PROPOSED: 'Pendiente de aceptación', QUESTIONED: 'Consulta enviada', ACCEPTED: 'Aceptada', APPLIED: 'Aplicada', SUPERSEDED: 'Reemplazada' };
const limaDate = value => value ? new Date(value).toLocaleString('es-PE', { timeZone: 'America/Lima' }) : 'Pendiente';

export default function CommercialChangesPage({ scope }) {
  const { listLicensesApi } = useApplicationServices().saasPlatform;
  const { listCommercialChanges, proposeCommercialChange, acceptCommercialChange, questionCommercialChange } = useApplicationServices().commercialChanges;

  const { user, token } = useAuth();
  const platform = isSuperAdminAccount(user);
  const [companies, setCompanies] = useState([]);
  const [organization, setOrganization] = useState(scope?.organizationId || '');
  const [selectedOrganization, setSelectedOrganization] = useState(scope?.organizationId || '');
  const [changes, setChanges] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [accepted, setAccepted] = useState({});
  const [questions, setQuestions] = useState({});
  const [draft, setDraft] = useState({ motive: '', termsText: '', percentageRate: '', maxBranches: '1', maxUsers: '5', effectiveAt: '' });
  const reload = useCallback(() => setRefresh(value => value + 1), []);
  useEffect(() => {
    if (!platform) return undefined;
    let active = true;
    listLicensesApi(token).then(licenses => {
      if (!active) return;
      const unique = new Map((Array.isArray(licenses) ? licenses : []).map(item => [item.organizationId, item]));
      setCompanies(Array.from(unique.values()).filter(item => item.organizationId));
    }).catch(() => { if (active) setCompanies([]); });
    return () => { active = false; };
  }, [platform, token]);
  useEffect(() => {
    if (platform && !selectedOrganization) { setChanges([]); return undefined; }
    const controller = new AbortController();
    setError('');
    setLoading(true);
    setChanges([]);
    listCommercialChanges(platform ? selectedOrganization : null, token, controller.signal)
      .then(value => { if (!controller.signal.aborted) setChanges(Array.isArray(value) ? value : []); })
      .catch(reason => { if (!controller.signal.aborted) setError(reason.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [platform, selectedOrganization, token, refresh]);

  const perform = async operation => {
    setBusy(true); setError(''); setMessage('');
    try { await operation(); setMessage('Operación registrada.'); setAccepted({}); reload(); }
    catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  };
  const create = event => {
    event.preventDefault();
    perform(() => proposeCommercialChange({
      organizationId: selectedOrganization, ...draft, percentageRate: Number(draft.percentageRate) / 100,
      maxBranches: Number(draft.maxBranches), maxUsers: Number(draft.maxUsers),
      effectiveAt: new Date(draft.effectiveAt).toISOString(),
    }, token));
  };
  return (
    <Stack spacing={3} sx={{ maxWidth: 1050, mx: 'auto' }}>
      <Typography>Los reajustes muestran motivo, condiciones, límites y fecha propuesta. La aceptación corresponde al administrador de la empresa. Una consulta permite solicitar aclaraciones antes de decidir.</Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {message && <Alert severity="success">{message}</Alert>}
      {platform && <Paper component="form" onSubmit={event => { event.preventDefault(); setSelectedOrganization(organization.trim()); reload(); }} sx={{ p: 3 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField required select={companies.length > 0} label={companies.length ? 'Empresa' : 'ID de empresa'} value={organization} onChange={event => setOrganization(event.target.value)} fullWidth>
            {companies.map(item => <MenuItem key={item.organizationId} value={item.organizationId}>{item.organizationName || item.organizationCode || item.organizationId}</MenuItem>)}
            {companies.length > 0 && organization && !companies.some(item => item.organizationId === organization) && <MenuItem value={organization}>{scope?.organizationName || 'Empresa seleccionada'}</MenuItem>}
          </TextField>
          <Button type="submit" variant="outlined">Consultar empresa</Button>
        </Stack>
      </Paper>}
      {platform && selectedOrganization && <Paper component="form" onSubmit={create} sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Typography variant="h6">Proponer reajuste</Typography>
          <TextField required label="Motivo" inputProps={{ minLength: 8 }} value={draft.motive} onChange={event => setDraft({ ...draft, motive: event.target.value })} />
          <TextField required multiline minRows={4} label="Condiciones completas de esta versión" value={draft.termsText} onChange={event => setDraft({ ...draft, termsText: event.target.value })} />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField required type="number" label="Comisión (%)" inputProps={{ min: 0, max: 100, step: '0.01' }} value={draft.percentageRate} onChange={event => setDraft({ ...draft, percentageRate: event.target.value })} />
            <TextField required type="number" label="Límite de sedes" inputProps={{ min: 1 }} value={draft.maxBranches} onChange={event => setDraft({ ...draft, maxBranches: event.target.value })} />
            <TextField required type="number" label="Cuentas de personal" inputProps={{ min: 1 }} value={draft.maxUsers} onChange={event => setDraft({ ...draft, maxUsers: event.target.value })} />
          </Stack>
          <TextField required type="datetime-local" label="Aplicar desde (hora del dispositivo)" slotProps={{ inputLabel: { shrink: true } }} value={draft.effectiveAt} onChange={event => setDraft({ ...draft, effectiveAt: event.target.value })} />
          <Button type="submit" variant="contained" disabled={busy}>Notificar propuesta a la empresa</Button>
        </Stack>
      </Paper>}
      {loading && <Typography role="status">Consultando condiciones…</Typography>}
      {changes.map(change => <Paper key={change.id} sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Typography variant="h6">Versión {change.version} · {labels[change.status] || change.status}</Typography>
          <Typography>{change.motive}</Typography>
          <Typography>Comisión {(Number(change.percentageRate) * 100).toLocaleString('es-PE')} % · Hasta {change.maxBranches} sedes · {change.maxUsers} cuentas de personal</Typography>
          <Typography variant="body2">Fecha propuesta {limaDate(change.effectiveAt)} · Lima</Typography>
          <Box sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{change.termsText}</Box>
          {change.consultationText && <Alert severity="info">{change.consultationText}</Alert>}
          {!platform && ['PROPOSED', 'QUESTIONED'].includes(change.status) && <>
            <FormControlLabel control={<Checkbox checked={accepted[change.id] || false} onChange={event => setAccepted({ ...accepted, [change.id]: event.target.checked })} />} label={'He leído y acepto expresamente la versión ' + change.version} />
            <Button variant="contained" disabled={busy || !accepted[change.id]} onClick={() => perform(() => acceptCommercialChange(change.id, change.version, token))}>Aceptar condiciones</Button>
            <TextField multiline minRows={2} label="Consulta sobre esta propuesta" value={questions[change.id] || ''} onChange={event => setQuestions({ ...questions, [change.id]: event.target.value })} />
            <Button variant="outlined" disabled={busy || (questions[change.id] || '').trim().length < 8} onClick={() => perform(() => questionCommercialChange(change.id, questions[change.id].trim(), token))}>Enviar consulta</Button>
          </>}
        </Stack>
      </Paper>)}
      {!loading && !changes.length && (!platform || selectedOrganization) && !error && <Typography>No hay propuestas registradas para esta empresa.</Typography>}
    </Stack>
  );
}
