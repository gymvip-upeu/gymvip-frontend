import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Chip, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Stack, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Button } from '../../components/common/Button.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { Alert } from '../../components/common/Alert.jsx';
import { RESERVATION_LABELS } from '../../../domain/model/classReservations.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { schedulePendingKey } from '../../../domain/model/scheduleChanges.js';
import ScheduleChangeDialog from '../../components/scheduling/ScheduleChangeDialog.jsx';

const date = value => value ? new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—';
const tabStatus = ['RESERVADA', 'LISTA_ESPERA', 'CANCELADA'];
export default function ClassReservationsPanel({ token, organizationId, branchId, canReadRoster, canManage, refreshKey, initialClassId }) {
  const { classReservations: service, uiPreferences, config } = useApplicationServices();
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(initialClassId || '');
  const [roster, setRoster] = useState({ loading: false, items: [], error: '' });
  const [rosterRefresh, setRosterRefresh] = useState(0);
  const [tab, setTab] = useState(0);
  const [proposal, setProposal] = useState(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [writeError, setWriteError] = useState('');
  const [unknown, setUnknown] = useState(false);
  const [notice, setNotice] = useState('');
  const [scheduleTarget, setScheduleTarget] = useState(null);
  const guard = useRef(false), generation = useRef(0), heading = useRef(null);
  useEffect(() => () => { generation.current++; }, []);
  const load = useCallback(async signal => {
    const current = ++generation.current;
    setLoading(true); setError('');
    try {
      const result = await service.list({ organizationId, branchId }, token, signal);
      if (signal?.aborted || current !== generation.current) return false;
      setItems(result); setUnknown(false); setRosterRefresh(value => value + 1); return true;
    } catch (failure) {
      if (!signal?.aborted && current === generation.current) setError(failure.message);
      return false;
    } finally { if (!signal?.aborted && current === generation.current) setLoading(false); }
  }, [service, token, organizationId, branchId]);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load, refreshKey]);
  useEffect(() => {
    if (!selected || !canReadRoster) return;
    const controller = new AbortController();
    heading.current?.focus();
    setRoster({ loading: true, items: [], error: '' });
    service.roster(selected, { organizationId, branchId }, token, controller.signal)
      .then(result => { if (!controller.signal.aborted) setRoster({ loading: false, items: result, error: '' }); })
      .catch(failure => { if (!controller.signal.aborted) setRoster({ loading: false, items: [], error: failure.message }); });
    return () => controller.abort();
  }, [service, selected, canReadRoster, organizationId, branchId, token, rosterRefresh]);
  async function cancelClass() {
    if (!proposal || guard.current || unknown) return;
    try {
      const key = schedulePendingKey(user?.id || user?.accountId, { organizationId, branchId }, config.apiBaseUrl, 'CLASS', proposal.id);
      if (uiPreferences.readTabSetting(key)) {
        setWriteError('Recupera primero la reprogramación pendiente desde el historial de horario. No se envió la cancelación.');
        return;
      }
    } catch {
      setWriteError('No se pudo consultar el intento de horario. Abre el historial antes de cancelar.');
      return;
    }
    guard.current = true; setSaving(true); setWriteError('');
    const current = generation.current;
    try {
      await service.cancelClass(proposal, { organizationId, branchId }, reason, token);
      if (current !== generation.current) return;
      setNotice('Clase cancelada. Las reservas y la espera conservan su historial y sus avisos.');
      setProposal(null); setReason(''); await load();
    } catch (failure) {
      if (current !== generation.current) return;
      setWriteError(failure.message); if (failure.uncertain) setUnknown(true);
    } finally { guard.current = false; setSaving(false); }
  }
  const chosen = items.find(item => item.id === selected);
  const scheduleItem = items.find(item => item.id === scheduleTarget?.id);
  const filtered = roster.items.filter(item => item.status === tabStatus[tab])
    .sort((a, b) => tab === 1 ? a.waitlistPosition - b.waitlistPosition : a.reservedAt.localeCompare(b.reservedAt));
  return <Stack component="section" aria-labelledby="class-reservations-heading" sx={{ gap: 2.5, minWidth: 0 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 2 }}>
      <Box><Typography id="class-reservations-heading" variant="h6">Clases, reservas y espera</Typography>
        <Typography variant="body2" color="text.secondary">La espera conserva el orden de solicitud. El cupo se confirma cuando hay disponibilidad y cobertura válida.</Typography></Box>
      <Button variant="secondary" disabled={loading || saving} onClick={() => load()}><Icon name="refresh" size={16} />Actualizar clases</Button>
    </Stack>
    {notice && <Alert variant="success" message={notice} onClose={() => setNotice('')} />}
    {error && <Alert variant="danger" message={error} />}
    {error && items.length > 0 && <Typography variant="body2" color="text.secondary">Se conserva la última consulta de esta sede. Actualiza antes de modificar una clase.</Typography>}
    {unknown && <Alert variant="warning" message="La cancelación no pudo confirmarse. Actualiza las clases antes de repetirla." />}
    {loading && <LinearProgress aria-label="Consultando clases" />}
    {!loading && !error && items.length === 0 && <Typography>No hay clases registradas en esta sede.</Typography>}
    {items.length > 0 && <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}><Table size="small" aria-label="Clases de la sede">
      <TableHead><TableRow>{['Clase y horario (Lima)', 'Entrenador y espacio', 'Confirmadas', 'En espera', 'Estado', 'Acciones'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead>
      <TableBody>{items.map(item => <TableRow key={item.id}>
        <TableCell><Typography fontWeight={600}>{item.title}</Typography><Typography variant="body2">{date(item.startsAt)} · {item.durationMinutes} min</Typography></TableCell>
        <TableCell>{item.trainerName}<Typography variant="body2" color="text.secondary">{item.spaceName || 'Sin espacio asignado'}</Typography></TableCell>
        <TableCell>{item.reservedCount} / {item.capacity}</TableCell><TableCell>{item.waitingCount}</TableCell>
        <TableCell><Chip size="small" label={item.status === 'PROGRAMADA' ? 'Programada' : item.status === 'CANCELADA' ? 'Cancelada' : item.status.toLowerCase().replaceAll('_', ' ')} /></TableCell>
        <TableCell><Stack direction="row" sx={{ gap: 1.5, flexWrap: 'wrap', py: 1 }}>
          {canReadRoster && item.manageableByMe && <Button variant="secondary" disabled={saving} onClick={() => { setSelected(item.id); setTab(0); setRosterRefresh(value => value + 1); }}><Icon name="users" size={16} />Ver participantes</Button>}
          {(item.manageableByMe || !canManage && canReadRoster) && <Button variant="secondary" disabled={loading || saving} onClick={() => setScheduleTarget({ id: item.id, action: '' })}><Icon name="eye" size={16} />Historial de horario</Button>}
          {canManage && item.manageableByMe && item.status === 'PROGRAMADA' && Date.parse(item.startsAt) > Date.now() && <Button variant="secondary" disabled={loading || saving || unknown || Boolean(error)} onClick={() => setScheduleTarget({ id: item.id, action: 'RESCHEDULE' })}><Icon name="calendar" size={16} />Reprogramar</Button>}
          {canManage && item.manageableByMe && item.status === 'PROGRAMADA' && Date.parse(item.startsAt) > Date.now() && <Button variant="secondary" disabled={loading || saving || unknown || Boolean(error)} onClick={() => { setProposal(item); setReason(''); setWriteError(''); }}><Icon name="x-circle" size={16} />Cancelar clase</Button>}
        </Stack></TableCell>
      </TableRow>)}</TableBody>
    </Table></TableContainer>}
    {canReadRoster && selected && <Stack sx={{ gap: 2, border: 1, borderColor: 'divider', borderRadius: 2, p: { xs: 2, sm: 3 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', gap: 2 }}>
        <Typography ref={heading} tabIndex={-1} variant="h6">Participantes · {chosen?.title || 'Clase seleccionada'}</Typography>
        <Button variant="secondary" onClick={() => setSelected('')}><Icon name="arrow-left" size={16} />Cerrar participantes</Button>
      </Stack>
      <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" scrollButtons="auto" aria-label="Estado de reservas">
        <Tab label={`Confirmadas (${roster.items.filter(item => item.status === 'RESERVADA').length})`} />
        <Tab label={`En espera (${roster.items.filter(item => item.status === 'LISTA_ESPERA').length})`} />
        <Tab label={`Historial de cancelación (${roster.items.filter(item => item.status === 'CANCELADA').length})`} />
      </Tabs>
      {roster.loading && <LinearProgress aria-label="Consultando participantes" />}
      {roster.error && <Stack sx={{ gap: 1.5 }}><Alert variant="danger" message={roster.error} /><Button variant="secondary" onClick={() => setRosterRefresh(value => value + 1)}><Icon name="refresh" size={16} />Reintentar participantes</Button></Stack>}
      {!roster.loading && !roster.error && filtered.length === 0 && <Typography>No hay participantes en este estado.</Typography>}
      {filtered.length > 0 && <TableContainer><Table size="small" aria-label="Participantes de la clase"><TableHead><TableRow><TableCell>Socio</TableCell><TableCell>Estado</TableCell><TableCell>Posición</TableCell><TableCell>Solicitud (Lima)</TableCell><TableCell>Cancelación (Lima)</TableCell></TableRow></TableHead>
        <TableBody>{filtered.map(item => <TableRow key={item.id}><TableCell>{item.memberName}</TableCell><TableCell>{RESERVATION_LABELS[item.status]}</TableCell><TableCell>{item.waitlistPosition || '—'}</TableCell><TableCell>{date(item.reservedAt)}</TableCell><TableCell>{date(item.cancelledAt)}</TableCell></TableRow>)}</TableBody>
      </Table></TableContainer>}
    </Stack>}
    <Dialog open={Boolean(proposal)} onClose={() => { if (!saving) setProposal(null); }} fullWidth maxWidth="sm" aria-labelledby="cancel-class-title">
      <DialogTitle id="cancel-class-title">Cancelar clase</DialogTitle>
      <DialogContent><Stack sx={{ gap: 2, pt: 1 }}>
        <Typography fontWeight={600}>{proposal?.title}</Typography><Typography>{proposal ? date(proposal.startsAt) : ''} (Lima)</Typography>
        <Typography>Se cancelarán las reservas confirmadas y la lista de espera. El historial se conserva y se registran avisos para los participantes. Esto no devuelve dinero ni sesiones consumidas por otras asistencias.</Typography>
        <TextField autoFocus label="Motivo de cancelación" multiline minRows={3} value={reason} disabled={saving || unknown} onChange={event => setReason(event.target.value)} required inputProps={{ minLength: 5, maxLength: 300 }} helperText="De 5 a 300 caracteres. Quedará en el registro de auditoría." />
        {writeError && <Alert variant="danger" message={writeError} />}
        {writeError && proposal && <Button variant="secondary" disabled={saving} onClick={() => { setScheduleTarget({ id: proposal.id, action: '' }); setProposal(null); }}><Icon name="eye" size={16} />Abrir historial de horario</Button>}
      </Stack></DialogContent>
      <DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button variant="secondary" disabled={saving} onClick={() => setProposal(null)}>Volver</Button>
        <Button variant="primary" disabled={saving || unknown || reason.trim().length < 5} onClick={cancelClass}><Icon name="x-circle" size={16} />{saving ? 'Cancelando…' : 'Confirmar cancelación'}</Button>
      </DialogActions>
    </Dialog>
    {scheduleItem && <ScheduleChangeDialog kind="CLASS" scope={{ organizationId, branchId }} resource={{ ...scheduleItem, label: scheduleItem.title, canEdit: scheduleItem.manageableByMe && scheduleItem.status === 'PROGRAMADA' && Date.parse(scheduleItem.startsAt) > Date.now(), canCancel: false }} initialAction={scheduleTarget.action} canManage={canManage && scheduleItem.manageableByMe && !unknown && !error && !loading} onClose={() => setScheduleTarget(null)} onChanged={() => load()} />}
  </Stack>;
}
