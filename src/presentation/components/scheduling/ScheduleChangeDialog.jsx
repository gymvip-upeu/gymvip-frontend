import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel, LinearProgress, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../common/Icons.jsx';
import { SCHEDULE_ACTIONS, scheduleCommand, restoreScheduleCommand, schedulePendingKey } from '../../../domain/model/scheduleChanges.js';
const local = value => Number.isFinite(Date.parse(value)) ? new Date(Date.parse(value) - 5 * 3600000).toISOString().slice(0, 16) : '';
const date = value => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
export default function ScheduleChangeDialog(props) {
  const { user, token } = useAuth(), { config } = useApplicationServices();
  return <ChangeDialog key={JSON.stringify([token, user?.id || user?.accountId, config.apiBaseUrl, props.scope.organizationId, props.scope.branchId, props.kind, props.resource.id, props.resource.revision])} {...props} />;
}
function ChangeDialog({ scope, kind, resource, initialAction = '', canManage, onClose, onChanged }) {
  const { token, user } = useAuth(), { scheduleChanges: service, uiPreferences, config } = useApplicationServices();
  const context = useMemo(() => ({ organizationId: scope.organizationId, branchId: scope.branchId }), [scope.organizationId, scope.branchId]);
  const [action, setAction] = useState(initialAction), [fields, setFields] = useState(() => kind === 'CLASS' ? { startsAtLima: local(resource.startsAt), durationMinutes: String(resource.durationMinutes), reason: '' } : { shiftDate: resource.shiftDate, startTime: resource.startTime, endTime: resource.endTime, notes: resource.notes, reason: '' });
  const [history, setHistory] = useState({ loading: true, value: null, error: '' }), [reload, setReload] = useState(0), [proposal, setProposal] = useState(null), [confirmed, setConfirmed] = useState(false), [saving, setSaving] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [stored] = useState(() => { try { const key = schedulePendingKey(user?.id || user?.accountId, context, config.apiBaseUrl, kind, resource.id), raw = uiPreferences.readTabSetting(key); return { key, value: raw ? restoreScheduleCommand(JSON.parse(raw), context, kind, resource.id) : null }; } catch { return { key: null, error: 'No se pudo recuperar el intento. Consulta el historial antes de otro cambio.' }; } });
  const [pending, setPending] = useState(stored.value), alive = useRef(true), guard = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { const controller = new AbortController(); setHistory({ loading: true, value: null, error: '' }); Promise.resolve().then(() => service.history(context, kind, resource.id, token, controller.signal)).then(value => { if (!controller.signal.aborted) setHistory({ loading: false, value, error: '' }); }).catch(e => { if (!controller.signal.aborted) setHistory({ loading: false, value: null, error: e.message }); }); return () => controller.abort(); }, [service, context, kind, resource.id, token, reload]);
  const stale = history.value && history.value.revision !== resource.revision, locked = saving || Boolean(pending) || Boolean(stored.error), allowed = canManage && (action === 'CANCEL' ? resource.canCancel : resource.canEdit);
  function prepare() {
    if (locked || !allowed || stale || !history.value) return;
    try {
      if (kind === 'CLASS' && fields.startsAtLima === local(resource.startsAt) && Number(fields.durationMinutes) === resource.durationMinutes || kind === 'SHIFT' && action === 'EDIT' && ['shiftDate', 'startTime', 'endTime', 'notes'].every(k => fields[k] === resource[k])) throw new Error('No hay cambios para guardar.');
      setProposal(scheduleCommand(context, kind, resource, { ...fields, action }, globalThis.crypto.randomUUID())); setConfirmed(false); setError('');
    } catch (e) { setError(e.message); }
  }
  async function send(command) {
    if (!command || guard.current || !canManage || !stored.key) return;
    try { uiPreferences.writeTabSetting(stored.key, JSON.stringify(command)); } catch { setError('No se conservó el intento. No se envió el cambio.'); return; }
    guard.current = true; setSaving(true); setPending(command); setError('');
    try { await service.command(context, kind, resource.id, command, token); if (!alive.current) return; uiPreferences.removeTabSetting(stored.key); setPending(null); setProposal(null); setAction(''); setNotice('Resultado confirmado. Consulta el listado actualizado y el historial.'); setReload(n => n + 1); onChanged?.(); }
    catch (e) { if (!alive.current) return; if ([400, 409].includes(e.status) && !e.uncertain) { try { uiPreferences.removeTabSetting(stored.key); setPending(null); setProposal(null); setReload(n => n + 1); } catch { setError('Conserva el mismo intento antes de otro cambio.'); return; } } setError(e.message || 'Recupera el mismo intento para conocer el resultado.'); }
    finally { guard.current = false; if (alive.current) setSaving(false); }
  }
  const title = proposal ? 'Confirmar cambio de horario' : action ? SCHEDULE_ACTIONS[action] : 'Historial de horario';
  return <Dialog open onClose={() => !saving && onClose()} fullWidth maxWidth="md" aria-labelledby="schedule-change-title">
    <DialogTitle id="schedule-change-title">{title}</DialogTitle><DialogContent><Stack sx={{ gap: 2.5, pt: 1 }}>
      <Typography variant="h6" sx={{ overflowWrap: 'anywhere' }}>{resource.label}</Typography>
      <Typography>{kind === 'CLASS' ? `${date(resource.startsAt)} (Lima) · ${resource.durationMinutes} minutos` : `${resource.shiftDate} · ${resource.startTime} a ${resource.endTime}${resource.endTime < resource.startTime ? ' del día siguiente' : ''} (Lima)`}</Typography>
      {saving && <LinearProgress aria-label="Registrando cambio de horario" />}{error && <Alert severity="error">{error}</Alert>}{stored.error && <Alert severity="error">{stored.error}</Alert>}{notice && <Alert severity="success">{notice}</Alert>}
      {pending && <Alert severity="warning" action={canManage && <Button disabled={saving} startIcon={<Icon name="refresh" />} onClick={() => send(pending)}>Recuperar intento</Button>}>Hay un intento de {SCHEDULE_ACTIONS[pending.payload.action]?.toLowerCase()} sin resultado confirmado. Se conserva su contenido; no registres otro cambio.</Alert>}
      {stale && <Alert severity="warning" action={<Button disabled={saving} onClick={onChanged}>Actualizar listado</Button>}>La revisión cambió. Actualiza el recurso antes de registrar otra operación.</Alert>}
      {proposal ? <>
        <Typography>{SCHEDULE_ACTIONS[proposal.payload.action]}</Typography>
        {proposal.payload.action !== 'CANCEL' && <Typography>{kind === 'CLASS' ? `${proposal.payload.startsAtLima.replace('T', ' ')} · ${proposal.payload.durationMinutes} minutos` : `${proposal.payload.shiftDate} · ${proposal.payload.startTime} a ${proposal.payload.endTime}${proposal.payload.endTime < proposal.payload.startTime ? ' del día siguiente' : ''}`} (Lima)</Typography>}
        {proposal.payload.action === 'EDIT' && <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{proposal.payload.notes || 'Sin observaciones de turno.'}</Typography>}
        <Typography sx={{ overflowWrap: 'anywhere' }}>{proposal.payload.reason}</Typography>
        <Typography>Las citas se conservan. El servidor rechazará el cambio si crea cruces o retira cobertura. {kind === 'CLASS' ? 'Se mantienen participantes y orden de espera; se registran avisos de la nueva fecha.' : 'No se borra el registro ni se modifican pagos o asistencia.'}</Typography>
        <FormControlLabel control={<Checkbox checked={confirmed} disabled={saving} onChange={e => setConfirmed(e.target.checked)} />} label="Revisé el cambio y confirmo esta operación." />
      </> : <>
        <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap' }}>{canManage && resource.canEdit && <Button disabled={locked} startIcon={<Icon name="edit" />} onClick={() => setAction(kind === 'CLASS' ? 'RESCHEDULE' : 'EDIT')}>{kind === 'CLASS' ? 'Reprogramar' : 'Editar turno'}</Button>}{canManage && kind === 'SHIFT' && resource.canCancel && <Button color="error" disabled={locked} startIcon={<Icon name="x-circle" />} onClick={() => setAction('CANCEL')}>Cancelar turno</Button>}<Button disabled={saving} startIcon={<Icon name="eye" />} onClick={() => setAction('')}>Ver historial</Button></Stack>
        {action && allowed && <>
          <Alert severity="info">{kind === 'CLASS' ? 'Se conservan entrenador, sala, sede y cupo. Todas las reservas confirmadas deben seguir siendo aptas para la nueva fecha. No se cancelarán participantes para acomodar el cambio.' : 'La edición conserva colaborador y sede. No se podrá quitar cobertura a clases o citas que dependan de este turno; un turno cancelado conserva su historial.'}</Alert>
          {action !== 'CANCEL' && <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>{kind === 'CLASS' ? <>
            <TextField required type="datetime-local" label="Nueva fecha y hora (Lima)" value={fields.startsAtLima} disabled={locked} onChange={e => setFields({ ...fields, startsAtLima: e.target.value })} slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }} />
            <TextField required label="Duración en minutos" value={fields.durationMinutes} disabled={locked} onChange={e => { if (/^\d{0,3}$/.test(e.target.value)) setFields({ ...fields, durationMinutes: e.target.value }); }} helperText="Entero entre 15 y 480; dentro del turno del entrenador." slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 3 } }} />
          </> : <>
            <TextField required type="date" label="Fecha de inicio del turno (Lima)" value={fields.shiftDate} disabled={locked} onChange={e => setFields({ ...fields, shiftDate: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
            {['startTime', 'endTime'].map(k => <TextField key={k} required type="time" label={k === 'startTime' ? 'Entrada (Lima)' : 'Salida (Lima)'} value={fields[k]} disabled={locked} onChange={e => setFields({ ...fields, [k]: e.target.value })} slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }} helperText={k === 'endTime' ? 'Si es anterior a la entrada, termina al día siguiente.' : 'Duración total: 15 minutos a 16 horas.'} />)}
            <TextField multiline minRows={2} label="Observaciones del turno" value={fields.notes} disabled={locked} onChange={e => setFields({ ...fields, notes: e.target.value })} slotProps={{ htmlInput: { maxLength: 400 } }} />
          </>}</Box>}
          <TextField required label="Motivo del cambio" multiline minRows={2} value={fields.reason} disabled={locked} onChange={e => setFields({ ...fields, reason: e.target.value })} helperText="De 8 a 300 caracteres. Se conserva en el historial." slotProps={{ htmlInput: { minLength: 8, maxLength: 300 } }} />
          <Button variant="contained" startIcon={<Icon name="check-circle" />} disabled={locked || stale || !history.value} onClick={prepare}>Revisar cambio</Button>
        </>}
        <Divider /><Typography variant="subtitle1">Cambios registrados</Typography>{history.loading && <LinearProgress aria-label="Consultando historial de horario" />}{history.error && <Alert severity="error" action={<Button onClick={() => setReload(n => n + 1)}>Reintentar historial</Button>}>{history.error} El listado sigue disponible.</Alert>}{history.value?.items.length === 0 && <Typography>No hay cambios de horario registrados para este recurso.</Typography>}{history.value?.items.map(e => <Box key={e.revision}><Typography>{SCHEDULE_ACTIONS[e.action]} · {date(e.recordedAt)} (Lima)</Typography><Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{e.reason}</Typography></Box>)}{history.value?.hasMore && <Typography>Se muestran los 100 cambios más recientes.</Typography>}
      </>}
    </Stack></DialogContent><DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button disabled={saving} onClick={() => proposal ? setProposal(null) : onClose()}>{proposal ? 'Volver al formulario' : 'Cerrar'}</Button>{proposal && <Button variant="contained" disabled={saving || !confirmed || !canManage} startIcon={<Icon name="check-circle" />} onClick={() => send(pending || proposal)}>{saving ? 'Registrando…' : 'Confirmar cambio'}</Button>}</DialogActions>
  </Dialog>;
}
