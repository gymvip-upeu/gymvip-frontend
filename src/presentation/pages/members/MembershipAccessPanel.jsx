import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, CardContent, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { FAMILY_RELATIONSHIPS, familyAssignmentPayload, studentVerificationPayload } from '../../../domain/model/membershipAccess.js';
import { canManageFamilyAccess, canVerifyStudentAccess } from '../../../domain/policy/membershipAccessPolicy.js';
import { planAccessDescription } from '../../../domain/model/planAccessTerms.js';
import CorporateMembershipPanel from './CorporateMembershipPanel.jsx';

const dateLabel = value => value ? new Intl.DateTimeFormat('es-PE', { timeZone: 'UTC' }).format(new Date(value + 'T00:00:00Z')) : '—';
const lastDay = value => new Date(Date.parse(value + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);

export default function MembershipAccessPanel({ client, organizationId, branchId, token, user, refreshKey, onChanged }) {
  const service = useApplicationServices().membershipAccess;
  const canFamily = canManageFamilyAccess(user), canStudent = canVerifyStudentAccess(user);
  const [data, setData] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [notice, setNotice] = useState(''), [attempt, setAttempt] = useState(0), [busy, setBusy] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false), [periodId, setPeriodId] = useState('');
  const [query, setQuery] = useState(''), [candidates, setCandidates] = useState([]), [searched, setSearched] = useState(false);
  const [searchBusy, setSearchBusy] = useState(false), [searchError, setSearchError] = useState(''), [beneficiary, setBeneficiary] = useState('');
  const [relationship, setRelationship] = useState(''), [consent, setConsent] = useState(false);
  const [studentForm, setStudentForm] = useState(null), [proposal, setProposal] = useState(null), [reason, setReason] = useState('');
  const writeRequest = useRef(null), searchRequest = useRef(null), guard = useRef(false);
  const identity = `${token}:${organizationId}:${branchId}:${client.id}`, current = useRef(identity); current.current = identity;
  const familyPeriods = data?.periods.filter(period => period.accessTerms.mode === 'FAMILY') || [];
  const selectedPeriod = familyPeriods.find(period => period.id === periodId);
  const selectedMembers = data?.familyMembers.filter(member => member.periodId === periodId) || [];
  const modifiable = selectedPeriod && selectedPeriod.paid && !selectedPeriod.cancelled && selectedPeriod.endExclusive > data.asOfDate;

  function apply(result) {
    setData(result); setNeedsRefresh(false); setCandidates([]); setBeneficiary(''); setSearched(false); setConsent(false);
    setPeriodId(previous => result.periods.some(period => period.id === previous && period.accessTerms.mode === 'FAMILY')
      ? previous : result.periods.find(period => period.accessTerms.mode === 'FAMILY')?.id || '');
  }
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(''); setNotice(''); setData(null);
    setProposal(null); setStudentForm(null); setNeedsRefresh(false); setBusy(false);
    service.read(client.id, organizationId, branchId, token, controller.signal).then(result => {
      if (!controller.signal.aborted && current.current === identity) apply(result);
    }).catch(failure => { if (!controller.signal.aborted && current.current === identity) setError(failure.message); })
      .finally(() => { if (!controller.signal.aborted && current.current === identity) setLoading(false); });
    return () => { controller.abort(); writeRequest.current?.abort(); searchRequest.current?.abort(); };
  }, [client.id, organizationId, branchId, token, identity, service, refreshKey, attempt]);

  async function search() {
    if (busy || !canFamily || !modifiable) return;
    searchRequest.current?.abort(); const controller = new AbortController(); searchRequest.current = controller;
    setSearchBusy(true); setSearchError(''); setBeneficiary(''); setCandidates([]); setSearched(false);
    try {
      const values = await service.candidates(client.id, organizationId, branchId, query, token, controller.signal);
      if (!controller.signal.aborted && current.current === identity) { setCandidates(values); setSearched(true); }
    } catch (failure) { if (!controller.signal.aborted && current.current === identity) setSearchError(failure.message); }
    finally { if (!controller.signal.aborted && current.current === identity) setSearchBusy(false); }
  }
  function prepareFamily(event) {
    event.preventDefault(); setError('');
    try {
      if (!canFamily || busy || needsRefresh) return;
      familyAssignmentPayload(selectedPeriod, beneficiary, relationship, consent);
      const candidate = candidates.find(person => person.id === beneficiary);
      if (!candidate) throw new Error('Busca y selecciona una ficha de socio existente en esta sede.');
      const known = selectedMembers.some(person => person.clientId === beneficiary);
      if (!known && selectedMembers.length + 1 >= selectedPeriod.accessTerms.maxMembers) throw new Error('Se alcanzó el máximo de personas distintas del período. Las plazas no se transfieren.');
      setProposal({ kind: 'family', period: selectedPeriod, candidate, relationship, consent });
    } catch (failure) { setError(failure.message); }
  }
  function openStudent() {
    setError(''); setProposal(null);
    setStudentForm({ institution: data.student?.institution || '', evidenceReference: data.student?.evidenceReference || '',
      validFrom: data.student?.validFrom || data.asOfDate, validUntil: data.student?.validUntil || '', evidenceReviewed: false });
  }
  function prepareStudent(event) {
    event.preventDefault(); setError('');
    try {
      const requestId = crypto.randomUUID();
      studentVerificationPayload(studentForm, data.student, requestId);
      if (studentForm.validUntil < data.asOfDate) throw new Error('La acreditación no puede estar vencida.');
      setProposal({ kind: 'student', values: { ...studentForm }, current: data.student, requestId });
    } catch (failure) { setError(failure.message); }
  }
  async function save() {
    if (!proposal || guard.current || needsRefresh) return;
    guard.current = true; setBusy(true); setError(''); const controller = new AbortController(); writeRequest.current = controller;
    try {
      let result;
      if (proposal.kind === 'student') result = await service.verifyStudent(client.id, organizationId, branchId, proposal.values, proposal.current, proposal.requestId, token, controller.signal);
      else if (proposal.kind === 'revokeStudent') result = await service.revokeStudent(client.id, organizationId, branchId, proposal.verification.id, reason, token, controller.signal);
      else if (proposal.kind === 'family') result = await service.assignFamily(client.id, organizationId, branchId, proposal.period, proposal.candidate.id, proposal.relationship, proposal.consent, token, controller.signal);
      else result = await service.revokeFamily(client.id, organizationId, branchId, proposal.period, proposal.member.clientId, token, controller.signal);
      if (!controller.signal.aborted && current.current === identity) {
        apply(result); setProposal(null); setStudentForm(null); setNotice('Condiciones de acceso actualizadas. Vuelve a cotizar si vas a contratar o renovar.'); onChanged?.();
      }
    } catch (failure) {
      if (!controller.signal.aborted && current.current === identity) { setError(failure.message); setNeedsRefresh(true); setProposal(null); setStudentForm(null); }
    } finally { guard.current = false; if (!controller.signal.aborted && current.current === identity) setBusy(false); }
  }
  function closeDialog() { if (!busy) { setStudentForm(null); setProposal(null); } }
  const selectedAdvanced = data?.periods.filter(period => period.accessTerms.mode !== 'INDIVIDUAL') || [];
  return <Card variant="outlined"><CardContent sx={{ p: { xs: 2, md: 3 } }}><Stack sx={{ gap: 3 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between', alignItems: { sm: 'center' } }}>
      <div><Typography component="h2" variant="h6">Modalidad y derechos del socio</Typography><Typography variant="body2" color="text.secondary">Acreditación estudiantil, grupo familiar y saldo de sesiones. No registra cobros.</Typography></div>
      <Button startIcon={<Icon name="refresh" size={16} />} disabled={loading || busy} onClick={() => { setStudentForm(null); setProposal(null); setAttempt(value => value + 1); }}>Actualizar</Button>
    </Stack>
    {error && <Alert severity="error">{error}</Alert>}{notice && <Alert severity="success">{notice}</Alert>}
    {needsRefresh && <Alert severity="warning">Actualiza antes de repetir una operación. El resultado incierto no se reenvía automáticamente.</Alert>}
    {loading ? <LinearProgress aria-label="Consultando derechos de membresía" /> : data && <>
      <Stack sx={{ gap: 1.5 }}>
        <Typography component="h3" variant="subtitle1" fontWeight={600}>Acreditación estudiantil</Typography>
        {data.student ? <>
          <Typography>{data.student.institution}</Typography><Typography variant="body2" color="text.secondary">Vigencia: {dateLabel(data.student.validFrom)} – {dateLabel(data.student.validUntil)}</Typography>
          <Chip size="small" sx={{ alignSelf: 'flex-start' }} label={data.student.validUntil < data.asOfDate ? 'Vencida' : data.student.validFrom > data.asOfDate ? 'Por comenzar' : 'Verificada'} />
        </> : <Typography color="text.secondary">No hay una acreditación estudiantil activa. El DNI no demuestra la condición de estudiante.</Typography>}
        {canStudent && <Stack direction="row" sx={{ gap: 1.5, flexWrap: 'wrap' }}>
          <Button variant="outlined" startIcon={<Icon name="edit" size={16} />} onClick={openStudent} disabled={busy || needsRefresh}>Registrar o actualizar acreditación</Button>
          {data.student && <Button color="error" onClick={() => { setReason(''); setProposal({ kind: 'revokeStudent', verification: data.student }); }} disabled={busy || needsRefresh}>Revocar acreditación</Button>}
        </Stack>}
      </Stack>
      <Stack sx={{ gap: 1.5, borderTop: 1, borderColor: 'divider', pt: 2.5 }}>
        <Typography component="h3" variant="subtitle1" fontWeight={600}>Períodos y sesiones</Typography>
        {!selectedAdvanced.length && <Typography color="text.secondary">No hay períodos propios familiares, estudiantiles o por sesiones entre los últimos 30. Contrata un plan del catálogo para crear un período.</Typography>}
        {selectedAdvanced.map(period => <Stack key={period.id} sx={{ gap: .75, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
          <Typography fontWeight={600}>{period.planName}</Typography><Typography variant="body2">{planAccessDescription(period.accessTerms)}</Typography>
          <Typography variant="body2" color="text.secondary">{dateLabel(period.startDate)} – {dateLabel(lastDay(period.endExclusive))} · {period.cancelled ? 'Cancelado' : !period.paid ? 'Sin cobertura pagada confirmada' : period.endExclusive <= data.asOfDate ? 'Vencido' : period.startDate > data.asOfDate ? 'Por comenzar' : 'Período pagado'}</Typography>
          {period.accessTerms.mode === 'SESSIONS' && <Typography>Usadas: {period.usedSessions} · Disponibles: {period.remainingSessions} de {period.accessTerms.includedSessions}</Typography>}
        </Stack>)}
        {data.beneficiaryPeriods.map(period => <Typography variant="body2" key={period.id}>Beneficiario familiar: {period.planName} · {dateLabel(period.startDate)} – {dateLabel(lastDay(period.endExclusive))}</Typography>)}
        <Typography variant="body2" color="text.secondary">Una sesión se consume al registrar asistencia, una por día. Las reservas de clases no consumen ni apartan sesiones del paquete. Un paquete agotado puede renovarse desde hoy; cada compra conserva sus fechas y saldo propios.</Typography>
      </Stack>
      <Stack sx={{ gap: 2, borderTop: 1, borderColor: 'divider', pt: 2.5 }}>
        <Typography component="h3" variant="subtitle1" fontWeight={600}>Beneficiarios del plan familiar</Typography>
        {!familyPeriods.length ? <Typography color="text.secondary">El titular necesita un período familiar pagado antes de asignar beneficiarios. Cada persona conserva su ficha y credenciales.</Typography> : <>
          <TextField select label="Período familiar" value={periodId} disabled={busy} onChange={event => { setPeriodId(event.target.value); setCandidates([]); setBeneficiary(''); setSearched(false); setConsent(false); }}>
            {familyPeriods.map(period => <MenuItem key={period.id} value={period.id}>{period.planName} · {dateLabel(period.startDate)} – {dateLabel(lastDay(period.endExclusive))}</MenuItem>)}
          </TextField>
          {selectedPeriod && <Typography variant="body2" color="text.secondary">Personas nominadas: {selectedMembers.length + 1} de {selectedPeriod.accessTerms.maxMembers}, incluido titular. Una baja conserva el historial y no libera plaza para otra persona distinta.</Typography>}
          {!modifiable && <Alert severity="info">Este período no permite cambios: comprueba pago, cancelación y vigencia.</Alert>}
          <Stack component="ul" sx={{ m: 0, p: 0, listStyle: 'none', gap: 1.5 }}>{selectedMembers.map(member => <Stack component="li" key={member.clientId} direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, justifyContent: 'space-between' }}>
            <div><Typography>{member.name}</Typography><Typography variant="body2" color="text.secondary">{member.code || 'Sin código'} · {FAMILY_RELATIONSHIPS.find(item => item.value === member.relationship)?.label} · {member.active ? 'Activo' : 'Baja registrada'}</Typography></div>
            {canFamily && member.active && <Button disabled={busy || needsRefresh || !modifiable} color="error" onClick={() => setProposal({ kind: 'revokeFamily', period: selectedPeriod, member })}>Dar de baja</Button>}
          </Stack>)}</Stack>
          {canFamily && modifiable && <Stack component="form" onSubmit={prepareFamily} sx={{ gap: 2 }}>
            <Typography variant="body2">Busca una ficha activa de la misma sede. Una persona dada de baja puede reactivarse; no es necesario crear otra cuenta.</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5 }}>
              <TextField label="Buscar socio por nombre o código" value={query} fullWidth disabled={busy || needsRefresh} slotProps={{ htmlInput: { maxLength: 80 } }}
                onChange={event => { searchRequest.current?.abort(); setSearchBusy(false); setQuery(event.target.value); setCandidates([]); setBeneficiary(''); setSearched(false); }} />
              <Button type="button" onClick={search} disabled={busy || searchBusy || needsRefresh || query.trim().length < 2} startIcon={<Icon name="search" size={16} />}>Buscar</Button>
            </Stack>
            {searchBusy && <LinearProgress aria-label="Buscando beneficiarios" />}{searchError && <Alert severity="error">{searchError}</Alert>}
            {searched && !candidates.length && <Typography color="text.secondary">No hay fichas activas con esa búsqueda en la sede del titular.</Typography>}
            {candidates.length > 0 && <TextField select label="Ficha del beneficiario" required value={beneficiary} onChange={event => setBeneficiary(event.target.value)} disabled={busy || needsRefresh}>
              {candidates.map(candidate => <MenuItem key={candidate.id} value={candidate.id}>{candidate.name} · {candidate.code || 'Sin código'}</MenuItem>)}
            </TextField>}
            <TextField select label="Vínculo" required value={relationship} onChange={event => setRelationship(event.target.value)} disabled={busy || needsRefresh}>
              {FAMILY_RELATIONSHIPS.map(item => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
            </TextField>
            <FormControlLabel control={<Checkbox checked={consent} onChange={event => setConsent(event.target.checked)} disabled={busy || needsRefresh} />} label="Confirmé el consentimiento de la persona o de su representante legal para esta afiliación familiar." />
            <Button type="submit" variant="outlined" startIcon={<Icon name="plus" size={16} />} disabled={busy || needsRefresh || !beneficiary || !consent} sx={{ alignSelf: 'flex-start' }}>Revisar asignación familiar</Button>
          </Stack>}
        </>}
      </Stack>
    </>}
    {data && <CorporateMembershipPanel client={client} periods={data.periods.filter(period => period.accessTerms.mode === 'CORPORATE')}
      organizationId={organizationId} branchId={branchId} token={token} onChanged={onChanged} />}
  </Stack></CardContent>
    <Dialog open={Boolean(studentForm || proposal)} onClose={closeDialog} fullWidth maxWidth="sm" aria-labelledby="membership-access-dialog-title">
      <DialogTitle id="membership-access-dialog-title">{proposal?.kind === 'revokeStudent' ? 'Revocar acreditación estudiantil' : proposal?.kind === 'revokeFamily' ? 'Dar de baja al beneficiario' : proposal ? 'Confirmar cambio de acceso' : 'Acreditación estudiantil'}</DialogTitle>
      <DialogContent>
        {proposal ? <Stack sx={{ gap: 2 }}>
          {proposal.kind === 'student' && <><Typography>{proposal.values.institution}</Typography><Typography>{dateLabel(proposal.values.validFrom)} – {dateLabel(proposal.values.validUntil)}</Typography><Typography variant="body2">Confirmas una revisión humana de la evidencia. La aprobación queda auditada y no registra un cobro.</Typography></>}
          {proposal.kind === 'family' && <><Typography>{proposal.candidate.name} · {proposal.period.planName}</Typography><Typography variant="body2">Obtendrá cobertura del período pagado, dentro de la misma sede. Conserva ficha y credenciales propias.</Typography></>}
          {proposal.kind === 'revokeFamily' && <><Typography>{proposal.member.name}</Typography><Typography variant="body2">Se retira su cobertura familiar para este período. El historial se conserva y la plaza no se transfiere a otra persona.</Typography></>}
          {proposal.kind === 'revokeStudent' && <><Typography>La revocación puede impedir el acceso de los períodos estudiantiles que dependan de esta acreditación.</Typography>
            <TextField label="Motivo de revocación" required multiline minRows={2} value={reason} onChange={event => setReason(event.target.value)} disabled={busy} slotProps={{ htmlInput: { maxLength: 300 } }} /></>}
        </Stack> : studentForm && <Stack component="form" id="student-verification-form" onSubmit={prepareStudent} sx={{ gap: 2.5, pt: 1 }}>
          <TextField label="Institución educativa" required value={studentForm.institution} onChange={event => setStudentForm({ ...studentForm, institution: event.target.value })} slotProps={{ htmlInput: { maxLength: 160 } }} />
          <TextField label="Referencia de evidencia revisada" required value={studentForm.evidenceReference} onChange={event => setStudentForm({ ...studentForm, evidenceReference: event.target.value })} slotProps={{ htmlInput: { maxLength: 200 } }} helperText="Usa una referencia interna; evita pegar documentos completos, contraseñas o enlaces públicos con datos personales." />
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2 }}>
            <TextField type="date" label="Válida desde" required fullWidth value={studentForm.validFrom} onChange={event => setStudentForm({ ...studentForm, validFrom: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField type="date" label="Válida hasta" required fullWidth value={studentForm.validUntil} onChange={event => setStudentForm({ ...studentForm, validUntil: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
          </Stack>
          <FormControlLabel control={<Checkbox checked={studentForm.evidenceReviewed} onChange={event => setStudentForm({ ...studentForm, evidenceReviewed: event.target.checked })} />} label="Revisé la evidencia y confirmé que acredita la condición de estudiante durante estas fechas." />
        </Stack>}
      </DialogContent>
      <DialogActions sx={{ p: 2.5, gap: 1, flexWrap: 'wrap' }}><Button onClick={closeDialog} disabled={busy}>Cancelar</Button>
        {proposal ? <Button variant="contained" startIcon={<Icon name="check-circle" size={16} />} onClick={save} disabled={busy || (proposal.kind === 'revokeStudent' && reason.trim().length < 5)}>{busy ? 'Guardando…' : 'Confirmar cambio'}</Button>
          : <Button type="submit" form="student-verification-form" variant="contained" startIcon={<Icon name="check-circle" size={16} />}>Revisar acreditación</Button>}
      </DialogActions>
    </Dialog>
  </Card>;
}
