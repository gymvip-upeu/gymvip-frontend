import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { corporateCreatePayload, corporateNominationPayload } from '../../../domain/model/corporateMembership.js';

export default function CorporateMembershipPanel({ client, periods, organizationId, branchId, token, onChanged }) {
  const { corporateMembership: service, membershipAccess } = useApplicationServices();
  const [chosen, setChosen] = useState(''), [data, setData] = useState(null), [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [stale, setStale] = useState(false), [uncertain, setUncertain] = useState(false), [proposal, setProposal] = useState(null);
  const [values, setValues] = useState({ sponsorRuc: '', sponsorName: '' });
  const [query, setQuery] = useState(''), [candidates, setCandidates] = useState([]), [member, setMember] = useState(''), [consent, setConsent] = useState(false);
  const [searchBusy, setSearchBusy] = useState(false), [searchError, setSearchError] = useState('');
  const selected = periods.find(period => period.id === chosen) || periods[0];
  const periodId = selected?.id || '';
  const identity = `${token}:${organizationId}:${branchId}:${client.id}:${periodId}`;
  const current = useRef(identity); current.current = identity;
  const previous = useRef(null), write = useRef(null), search = useRef(null), pendingCreate = useRef(null);
  useEffect(() => {
    if (!periodId) return undefined;
    const controller = new AbortController();
    if (previous.current !== identity) {
      setData(null); setProposal(null); setUncertain(false); setCandidates([]); setMember(''); setConsent(false);
      setBusy(false); setSearchBusy(false); setSearchError(''); setQuery(''); setNotice('');
      setValues({ sponsorRuc: '', sponsorName: '' }); pendingCreate.current = null; previous.current = identity;
    }
    setLoading(true); setError(''); setStale(true);
    service.read(client.id, periodId, organizationId, branchId, token, controller.signal).then(result => {
      if (controller.signal.aborted || current.current !== identity) return;
      setData(result); setStale(false);
      if (pendingCreate.current && result.contract?.requestId === pendingCreate.current.requestId) {
        pendingCreate.current = null; setUncertain(false); setProposal(null); setNotice('El contrato ya está registrado. Puedes revisar su nómina.');
      } else if (!pendingCreate.current) { setUncertain(false); setProposal(null); }
    }).catch(failure => { if (!controller.signal.aborted && current.current === identity) setError(failure.message); })
      .finally(() => { if (!controller.signal.aborted && current.current === identity) setLoading(false); });
    return () => { controller.abort(); write.current?.abort(); search.current?.abort(); write.current = null; search.current = null; };
  }, [client.id, periodId, organizationId, branchId, token, identity, service, refresh]);

  async function find() {
    if (searchBusy || query.trim().length < 2 || !data?.canManage || stale) return;
    const controller = new AbortController(); search.current?.abort(); search.current = controller; setSearchBusy(true); setSearchError('');
    try {
      const result = await membershipAccess.candidates(client.id, organizationId, branchId, query, token, controller.signal);
      if (!controller.signal.aborted && current.current === identity) { setCandidates(result); if (!result.length) setSearchError('No encontramos fichas activas con esa búsqueda en esta sede.'); }
    } catch (failure) { if (!controller.signal.aborted && current.current === identity) setSearchError(failure.message); }
    finally { if (search.current === controller && current.current === identity) setSearchBusy(false); }
  }
  function prepare(event, kind, person) {
    event?.preventDefault(); if (busy || loading || stale || uncertain) return; setError(''); setNotice('');
    try {
      if (kind === 'CREATE') {
        if (!data?.canConfigure) return;
        const payload = corporateCreatePayload(values, crypto.randomUUID()); setProposal({ kind, values: payload });
      } else if (kind === 'NOMINATE') {
        corporateNominationPayload(data, member, consent);
        setProposal({ kind, member, name: member === client.id ? 'Pagador de la membresía' : candidates.find(row => row.id === member)?.name, revision: data.contract.revision });
      } else if (data?.canManage) setProposal({ kind, member: person.clientId, name: person.name, revision: data.contract.revision });
    } catch (failure) { setError(failure.message); }
  }
  async function save(recover = false) {
    if (!proposal || write.current || loading || stale || (!recover && uncertain)) return;
    if (proposal.kind === 'CREATE' ? !data?.canConfigure : !data?.canManage || proposal.revision !== data.contract?.revision) { setError('Los permisos o la nómina cambiaron. Actualiza el estado antes de confirmar.'); return; }
    const controller = new AbortController(); write.current = controller; setBusy(true); setError('');
    try {
      let result;
      if (proposal.kind === 'CREATE') {
        pendingCreate.current = proposal.values;
        result = await service.create(client.id, periodId, organizationId, branchId, data, proposal.values, proposal.values.requestId, token, controller.signal);
      } else if (proposal.kind === 'NOMINATE') result = await service.nominate(client.id, periodId, organizationId, branchId, data, proposal.member, true, token, controller.signal);
      else result = await service.revoke(client.id, periodId, organizationId, branchId, data, proposal.member, token, controller.signal);
      if (controller.signal.aborted || current.current !== identity) return;
      setData(result); setStale(false); setUncertain(false); setProposal(null); pendingCreate.current = null;
      setMember(''); setConsent(false); setNotice('Cambio confirmado. La cobertura procede del período pagado y de su nómina vigente.'); onChanged?.();
    } catch (failure) {
      if (controller.signal.aborted || current.current !== identity) return;
      setError(failure.message); setStale(true);
      if (failure.uncertain) setUncertain(true);
      else { setProposal(null); pendingCreate.current = null; }
    } finally { if (write.current === controller) { write.current = null; if (current.current === identity) setBusy(false); } }
  }
  if (!periods.length) return null;
  const disabled = busy || loading || stale || uncertain;
  return <Stack component="section" aria-labelledby="corporate-membership-title" sx={{ gap: 2.5, borderTop: 1, borderColor: 'divider', pt: 3 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between', alignItems: { sm: 'center' } }}>
      <div><Typography component="h3" id="corporate-membership-title" variant="h6">Contrato corporativo</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: '70ch' }}>Un pagador y una nómina por período. Cada beneficiario conserva su ficha, credenciales y QR. El pago no concede acceso automático al pagador.</Typography></div>
      <Button onClick={() => setRefresh(value => value + 1)} disabled={busy || loading} startIcon={<Icon name="refresh" size={16} />}>Actualizar contrato</Button>
    </Stack>
    <TextField select label="Período corporativo" value={periodId} disabled={busy || loading} onChange={event => { setChosen(event.target.value); setBusy(false); }}>
      {periods.map(period => <MenuItem key={period.id} value={period.id}>{period.planName} · {period.startDate}</MenuItem>)}
    </TextField>
    {loading && <LinearProgress aria-label="Consultando contrato corporativo" />}
    {error && <Alert severity="error">{error}</Alert>}{notice && <Alert severity="success">{notice}</Alert>}
    {uncertain && <Alert severity="warning">El resultado no está confirmado. Actualiza el estado; no registres otro contrato.
      {pendingCreate.current && !stale && data?.canConfigure && <Button onClick={() => save(true)} disabled={busy}>Recuperar mismo intento</Button>}</Alert>}
    {data && <>
      {data.contract ? <Stack sx={{ gap: 1 }}><Typography fontWeight={600}>{data.contract.code} · {data.contract.sponsorName}</Typography>
        <Typography variant="body2" color="text.secondary">RUC {data.contract.sponsorRuc} · {data.nominees.length} de {data.maxMembers} personas distintas nominadas. Las bajas conservan su plaza histórica.</Typography>
        <Typography variant="body2">Cada renovación conserva el contrato; su nómina se confirma de nuevo para ese período.</Typography></Stack>
        : <Alert severity="info">Este período necesita registrar su patrocinador antes de nominar personas. No se genera un segundo cobro.</Alert>}
      {!data.paid || data.cancelled ? <Alert severity="info">El período debe estar pagado y no cancelado para configurar acceso.</Alert> : null}
      {data.canConfigure && !uncertain && <Stack component="form" onSubmit={event => prepare(event, 'CREATE')} sx={{ gap: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2 }}>
          <TextField label="RUC del patrocinador" required value={values.sponsorRuc} disabled={disabled} fullWidth onChange={event => { if (/^\d{0,11}$/.test(event.target.value)) setValues({ ...values, sponsorRuc: event.target.value }); }} slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 11, pattern: '[0-9]{11}' } }} />
          <TextField label="Nombre del patrocinador" required value={values.sponsorName} disabled={disabled} fullWidth onChange={event => setValues({ ...values, sponsorName: event.target.value })} slotProps={{ htmlInput: { maxLength: 160 } }} />
        </Stack>
        <Typography variant="body2" color="text.secondary">La validación del dígito de RUC no acredita representación ni verificación SUNAT. Registra los datos del contrato revisado.</Typography>
        <Button type="submit" variant="outlined" disabled={disabled} startIcon={<Icon name="plus" size={16} />} sx={{ alignSelf: 'flex-start' }}>Revisar contrato</Button>
      </Stack>}
      {data.contract && <Stack component="ul" sx={{ gap: 2, m: 0, p: 0, listStyle: 'none' }}>
        {!data.nominees.length && <Typography component="li" color="text.secondary">Aún no hay personas nominadas en este período.</Typography>}
        {data.nominees.map(person => <Stack component="li" key={person.clientId} direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, justifyContent: 'space-between', alignItems: { sm: 'center' } }}>
          <div><Typography>{person.name}</Typography><Typography variant="body2" color="text.secondary">{person.code || 'Sin código'} · {person.active ? 'Nominación activa' : 'Baja registrada'}</Typography></div>
          {person.active && data.canManage && <Button color="error" disabled={disabled} startIcon={<Icon name="trash" size={16} />} onClick={() => prepare(null, 'REVOKE', person)}>Retirar nominación</Button>}
        </Stack>)}
      </Stack>}
      {data.canManage && !uncertain && <Stack component="form" onSubmit={event => prepare(event, 'NOMINATE')} sx={{ gap: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5 }}>
          <TextField label="Buscar ficha por nombre o código" value={query} disabled={disabled} fullWidth onChange={event => { search.current?.abort(); setSearchBusy(false); setQuery(event.target.value); setCandidates([]); setMember(''); setConsent(false); }} slotProps={{ htmlInput: { maxLength: 80 } }} />
          <Button onClick={find} disabled={disabled || searchBusy || query.trim().length < 2} startIcon={<Icon name="search" size={16} />}>Buscar ficha</Button>
        </Stack>
        {searchBusy && <LinearProgress aria-label="Buscando fichas" />}{searchError && <Alert severity="info">{searchError}</Alert>}
        <TextField select label="Persona a nominar" required value={member} disabled={disabled} onChange={event => { setMember(event.target.value); setConsent(false); }}>
          <MenuItem value={client.id}>Pagador de esta membresía</MenuItem>
          {candidates.map(person => <MenuItem key={person.id} value={person.id}>{person.name} · {person.code || 'Sin código'}</MenuItem>)}
        </TextField>
        <FormControlLabel control={<Checkbox checked={consent} disabled={disabled} onChange={event => setConsent(event.target.checked)} />} label="Confirmé el consentimiento de la persona o de su representante legal para esta nominación." />
        <Button type="submit" variant="outlined" disabled={disabled || !member || !consent} startIcon={<Icon name="plus" size={16} />} sx={{ alignSelf: 'flex-start' }}>Revisar nominación</Button>
      </Stack>}
      {!data.canConfigure && !data.canManage && <Typography variant="body2" color="text.secondary">Consulta del contrato. Las acciones dependen de tus permisos y de la vigencia del período.</Typography>}
    </>}
    <Dialog open={Boolean(proposal) && !uncertain} onClose={() => { if (!busy) setProposal(null); }} fullWidth maxWidth="sm" aria-labelledby="corporate-confirm-title">
      <DialogTitle id="corporate-confirm-title">{proposal?.kind === 'CREATE' ? 'Confirmar contrato corporativo' : proposal?.kind === 'REVOKE' ? 'Retirar nominación corporativa' : 'Confirmar nominación corporativa'}</DialogTitle>
      <DialogContent><Stack sx={{ gap: 2 }}>{proposal?.kind === 'CREATE' ? <><Typography>{proposal.values.sponsorName} · RUC {proposal.values.sponsorRuc}</Typography><Typography>No genera otro pago ni otorga acceso al pagador sin una nominación.</Typography></>
        : <><Typography>{proposal?.name}</Typography><Typography>{proposal?.kind === 'REVOKE' ? 'Retira el acceso derivado de este contrato. Conserva el historial y las otras membresías de la persona.' : 'Usará una plaza del período pagado, con identidad propia y dentro de esta sede.'}</Typography></>}</Stack></DialogContent>
      <DialogActions sx={{ p: 2.5, gap: 1 }}><Button disabled={busy} onClick={() => setProposal(null)}>Cancelar</Button><Button variant="contained" disabled={disabled} startIcon={<Icon name="check-circle" size={16} />} onClick={() => save()}>{busy ? 'Guardando…' : 'Confirmar cambio'}</Button></DialogActions>
    </Dialog>
  </Stack>;
}
