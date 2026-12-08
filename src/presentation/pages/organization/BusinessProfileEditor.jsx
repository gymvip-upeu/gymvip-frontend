import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, CardContent, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { businessProfilePayload } from '../../../domain/model/businessProfile.js';
import { canManageBusinessProfile } from '../../../domain/policy/businessProfilePolicy.js';

export default function BusinessProfileEditor({ organizationId, token, user }) {
  const service = useApplicationServices().businessProfile;
  const editable = canManageBusinessProfile(user);
  const [types, setTypes] = useState([]);
  const [detail, setDetail] = useState(null);
  const [primary, setPrimary] = useState('');
  const [disciplines, setDisciplines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [proposal, setProposal] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const saveRequest = useRef(null);
  const saveGuard = useRef(false);
  const identity = `${organizationId}:${token}`;
  const currentContext = useRef(identity);
  currentContext.current = identity;

  const apply = useCallback(result => {
    setDetail(result); setPrimary(result.primaryType); setDisciplines(result.disciplines); setNeedsRefresh(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setDetail(null); setTypes([]); setPrimary(''); setDisciplines([]); setSaving(false); setNeedsRefresh(false);
    setError(''); setNotice(''); setProposal(null); setLoading(Boolean(organizationId && token));
    if (organizationId && token) {
      Promise.all([service.listTypes(token, controller.signal), service.read(organizationId, token, controller.signal)])
        .then(([options, profile]) => {
          if (!controller.signal.aborted && currentContext.current === identity) { setTypes(options); apply(profile); }
        }).catch(failure => {
          if (!controller.signal.aborted && currentContext.current === identity) setError(failure.message);
        }).finally(() => {
          if (!controller.signal.aborted && currentContext.current === identity) setLoading(false);
        });
    }
    return () => { controller.abort(); saveRequest.current?.abort(); };
  }, [organizationId, token, identity, service, attempt, apply]);

  function selectPrimary(value) {
    setPrimary(value);
    setDisciplines(current => current.includes(value) ? current : [...current, value]);
  }

  function confirm(event) {
    event.preventDefault(); setError(''); setNotice('');
    try {
      if (!editable || !detail || saving || needsRefresh) return;
      setProposal(businessProfilePayload(primary, disciplines, detail.revision));
    } catch (failure) { setError(failure.message); }
  }

  async function save() {
    if (!proposal || saveGuard.current || !editable) return;
    saveGuard.current = true;
    const controller = new AbortController(); saveRequest.current = controller;
    setSaving(true); setError('');
    try {
      const result = await service.save(organizationId, proposal.primaryType, proposal.disciplines, proposal.expectedRevision, token, controller.signal);
      if (!controller.signal.aborted && currentContext.current === identity) {
        apply(result); setProposal(null); setNotice('Tipo de negocio y actividades actualizados para esta empresa.');
      }
    } catch (failure) {
      if (!controller.signal.aborted && currentContext.current === identity) {
        setError(failure.message); setProposal(null);
        setNeedsRefresh(true);
      }
    } finally {
      saveGuard.current = false;
      if (!controller.signal.aborted && currentContext.current === identity) setSaving(false);
    }
  }

  const label = code => types.find(type => type.code === code)?.label || code;
  return <Card variant="outlined"><CardContent sx={{ p: { xs: 2, md: 3 } }}>
    <Stack sx={{ gap: 2.5 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 2 }}>
        <div><Typography variant="h6" component="h2">Tipo de negocio y actividades</Typography>
          <Typography variant="body2" color="text.secondary">Configura la empresa seleccionada. Sus módulos y permisos siguen dependiendo del plan y del rol.</Typography></div>
        {organizationId && <Button startIcon={<Icon name="refresh" size={16} />} onClick={() => setAttempt(value => value + 1)} disabled={loading || saving}>Actualizar</Button>}
      </Stack>
      {!organizationId ? <Alert severity="info">Selecciona una empresa para consultar esta configuración.</Alert>
        : loading ? <LinearProgress aria-label="Consultando tipo de negocio" />
        : <>
          {error && <Alert severity="error">{error}</Alert>}
          {notice && <Alert severity="success">{notice}</Alert>}
          {needsRefresh && <Alert severity="warning">Consulta la versión actual antes de volver a guardar. Los cambios no se reenvían automáticamente.</Alert>}
          {detail && !editable && <Stack sx={{ gap: 1 }}>
            <Typography>{detail.configured ? `Tipo principal: ${label(detail.primaryType)}` : 'La empresa todavía no tiene sus actividades configuradas.'}</Typography>
            <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>{detail.disciplines.map(code => <Chip key={code} label={label(code)} />)}</Stack>
            <Typography variant="body2" color="text.secondary">Los cambios los realiza la administración de empresa.</Typography>
          </Stack>}
          {detail && editable && <form onSubmit={confirm}>
            <Stack sx={{ gap: 2.5 }}>
              {!detail.configured && <Alert severity="info">Selecciona el tipo principal y las actividades que ofrece tu empresa.</Alert>}
              <TextField select label="Tipo principal" required fullWidth value={primary} onChange={event => selectPrimary(event.target.value)} disabled={saving || needsRefresh}>
                <MenuItem value="" disabled>Selecciona un tipo</MenuItem>{types.map(type => <MenuItem value={type.code} key={type.code}>{type.label}</MenuItem>)}
              </TextField>
              <Stack component="fieldset" sx={{ gap: 1, m: 0, p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Typography component="legend" variant="body2">Actividades de la empresa</Typography>
                {types.map(type => <FormControlLabel key={type.code} label={type.label} control={<Checkbox checked={disciplines.includes(type.code)}
                  disabled={saving || needsRefresh || type.code === primary} onChange={event => setDisciplines(current => event.target.checked ? [...current, type.code] : current.filter(code => code !== type.code))} />} />)}
                <Typography variant="body2" color="text.secondary">La actividad principal siempre queda incluida. Esta clasificación no publica la empresa ni cambia su licencia.</Typography>
              </Stack>
              <Button type="submit" variant="contained" startIcon={<Icon name="check-circle" size={16} />} disabled={!primary || saving || needsRefresh} sx={{ alignSelf: 'flex-start' }}>Guardar configuración</Button>
            </Stack>
          </form>}
        </>}
    </Stack>
    <Dialog open={Boolean(proposal)} onClose={() => { if (!saving) setProposal(null); }} fullWidth maxWidth="sm" aria-labelledby="business-profile-confirm-title">
      <DialogTitle id="business-profile-confirm-title">Confirmar actividades de la empresa</DialogTitle>
      <DialogContent><Stack sx={{ gap: 2 }}>
        <Typography>Tipo principal: {proposal ? label(proposal.primaryType) : ''}</Typography>
        <Typography>Actividades: {proposal?.disciplines.map(label).join(', ')}</Typography>
        <Typography variant="body2" color="text.secondary">El cambio queda auditado y solo se aplica a la empresa seleccionada.</Typography>
      </Stack></DialogContent>
      <DialogActions sx={{ p: 2, gap: 1, flexWrap: 'wrap' }}>
        <Button onClick={() => setProposal(null)} disabled={saving}>Cancelar</Button>
        <Button variant="contained" startIcon={<Icon name="check-circle" size={16} />} onClick={save} disabled={saving}>{saving ? 'Guardando…' : 'Confirmar cambio'}</Button>
      </DialogActions>
    </Dialog>
  </CardContent></Card>;
}
