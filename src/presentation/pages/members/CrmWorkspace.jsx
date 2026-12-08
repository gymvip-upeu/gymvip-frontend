import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { CRM_CATEGORIES, CRM_STATES, crmCommand, crmQuery, crmStorageKey, restoreCrmCommand } from '../../../domain/model/crm.js';
import { canReadCampaigns } from '../../../domain/policy/crmPolicy.js';
import CrmCampaignWorkspace from './CrmCampaignWorkspace.jsx';

const labels = { CREATE: 'Crear seguimiento', EDIT: 'Guardar cambios', DONE: 'Finalizar seguimiento', CANCEL: 'Cancelar seguimiento' };
const empty = today => ({ clientId: '', title: '', category: 'GENERAL', dueDate: today || '', reason: '' });
const time = date => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(date));

export default function CrmWorkspace({ scope }) {
  const { token, user } = useAuth();
  const { crm: service, uiPreferences, config } = useApplicationServices();
  const context = useMemo(() => ({ organizationId: scope.organizationId, branchId: scope.branchId }), [scope.organizationId, scope.branchId]);
  const [draft, setDraft] = useState({ status: 'OPEN', owner: 'MINE', query: '', page: 0, size: 25 }), [applied, setApplied] = useState(draft);
  const [list, setList] = useState({ loading: true, value: null, error: '' }), [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState(''), [detail, setDetail] = useState({ loading: false, value: null, error: '' });
  const [creating, setCreating] = useState(false), [fields, setFields] = useState(empty), [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState({ loading: false, items: [], error: '', query: '' });
  const [proposal, setProposal] = useState(null), [saving, setSaving] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [restored] = useState(() => { try { const key = crmStorageKey(user?.id || user?.accountId, context, config.apiBaseUrl), raw = uiPreferences.readTabSetting(key); return { key, command: raw ? restoreCrmCommand(JSON.parse(raw), context) : null, error: '' }; } catch { return { key: null, command: null, error: 'No se pudo recuperar el intento guardado. Consulta los seguimientos antes de registrar otro.' }; } });
  const [pending, setPending] = useState(restored.command), mounted = useRef(true), guard = useRef(false), searchController = useRef(null);
  const task = detail.value?.task, today = list.value?.today || '', locked = saving || Boolean(pending) || Boolean(restored.error);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; searchController.current?.abort(); }; }, []);
  useEffect(() => {
    const controller = new AbortController(); setList({ loading: true, value: null, error: '' });
    Promise.resolve().then(() => service.list(context, applied, token, controller.signal)).then(value => { if (!controller.signal.aborted) setList({ loading: false, value, error: '' }); })
      .catch(failure => { if (!controller.signal.aborted) setList({ loading: false, value: null, error: failure.message }); });
    return () => controller.abort();
  }, [service, context, applied, token, refresh]);
  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController(); setDetail({ loading: true, value: null, error: '' }); setProposal(null);
    Promise.resolve().then(() => service.detail(context, selected, token, controller.signal)).then(value => { if (!controller.signal.aborted) { setDetail({ loading: false, value, error: '' }); setFields({ ...value.task, reason: '' }); } })
      .catch(failure => { if (!controller.signal.aborted) setDetail({ loading: false, value: null, error: failure.message }); });
    return () => controller.abort();
  }, [service, context, selected, token, refresh]);
  function openCreate() { setFields(empty(today)); setQuery(''); setCandidates({ loading: false, items: [], error: '', query: '' }); setError(''); setCreating(true); }
  function search(event) {
    event.preventDefault(); searchController.current?.abort(); const controller = new AbortController(); searchController.current = controller;
    setFields(value => ({ ...value, clientId: '' })); setCandidates({ loading: true, items: [], error: '', query: query.trim() });
    Promise.resolve().then(() => service.candidates(context, query, token, controller.signal)).then(items => { if (!controller.signal.aborted && mounted.current) setCandidates({ loading: false, items, error: '', query: query.trim() }); })
      .catch(failure => { if (!controller.signal.aborted && mounted.current) setCandidates({ loading: false, items: [], error: failure.message, query: query.trim() }); });
  }
  function prepare(action) {
    if (locked) return; setError('');
    try { setProposal(crmCommand(context, action === 'CREATE' ? null : task, { ...fields, action, reason: action === 'CREATE' ? 'Alta de seguimiento por responsable' : fields.reason }, globalThis.crypto.randomUUID(), today)); }
    catch (failure) { setError(failure.message); }
  }
  async function confirm(command) {
    if (!command || guard.current || !restored.key) return;
    try { uiPreferences.writeTabSetting(restored.key, JSON.stringify(command)); } catch { setError('No se pudo conservar el intento. No se envió el cambio.'); return; }
    guard.current = true; setSaving(true); setPending(command); setError('');
    try {
      const result = await service.command(context, command, token); if (!mounted.current) return;
      uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setCreating(false); setSelected(result.taskId);
      setNotice('Seguimiento registrado. No se enviaron mensajes al miembro.'); setRefresh(value => value + 1);
    } catch (failure) {
      if (!mounted.current) return;
      if ([400, 409].includes(failure.status) && !failure.uncertain) { try { uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setRefresh(value => value + 1); } catch { setError('Conserva el intento y consulta su estado antes de otro cambio.'); return; } }
      setError(failure.message || 'Recupera el mismo intento antes de registrar otro cambio.');
    } finally { guard.current = false; if (mounted.current) setSaving(false); }
  }
  const pendingNotice = pending && <Alert severity="warning" action={<Button disabled={saving} onClick={() => confirm(pending)} startIcon={<Icon name="refresh" />}>Recuperar intento</Button>}>Pendiente: {labels[pending.payload.action]}. {pending.payload.title || 'Consulta la resolución de la tarea original'}. No registres otro cambio hasta confirmar su resultado.</Alert>;
  const form = <Stack sx={{ gap: 2 }}>
    <TextField label="Título del seguimiento" value={fields.title || ''} onChange={event => setFields({ ...fields, title: event.target.value })} disabled={locked} required slotProps={{ htmlInput: { minLength: 8, maxLength: 140 } }} helperText="8–140 caracteres. Evita datos de salud, documentos o contactos en el título." />
    <TextField select label="Motivo de seguimiento" value={fields.category || 'GENERAL'} onChange={event => setFields({ ...fields, category: event.target.value })} disabled={locked}>{Object.entries(CRM_CATEGORIES).map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}</TextField>
    <TextField type="date" label="Vencimiento (Lima)" value={fields.dueDate || ''} onChange={event => setFields({ ...fields, dueDate: event.target.value })} disabled={locked} required slotProps={{ inputLabel: { shrink: true } }} />
    {!creating && <TextField multiline minRows={2} label="Motivo del cambio o resultado" value={fields.reason || ''} onChange={event => setFields({ ...fields, reason: event.target.value })} disabled={locked} required helperText="8–500 caracteres. No incluyas información sensible." slotProps={{ htmlInput: { minLength: 8, maxLength: 500 } }} />}
  </Stack>;
  return <Stack component="section" sx={{ gap: 2.5, minWidth: 0 }} aria-labelledby="crm-title">
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between' }}><Box><Typography id="crm-title" variant="h5">Seguimiento de miembros</Typography><Typography variant="body2">Sede de seguimiento: {scope.branchName || 'la seleccionada arriba'}. Registrar una tarea no concede permiso de contacto ni envía una campaña.</Typography></Box><Button variant="contained" startIcon={<Icon name="plus" />} disabled={!list.value?.canCreate || locked} onClick={openCreate}>Nuevo seguimiento</Button></Stack>
    <Box component="form" onSubmit={event => { event.preventDefault(); try { setApplied(crmQuery({ ...draft, page: 0 })); setError(''); } catch (failure) { setError(failure.message); } }} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 1fr 1fr auto' }, gap: 2 }}>
      <TextField label="Título, miembro o código" value={draft.query} onChange={event => setDraft({ ...draft, query: event.target.value })} slotProps={{ htmlInput: { maxLength: 100 } }} />
      <TextField select label="Estado" value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value })}>{Object.entries(CRM_STATES).map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}</TextField>
      <TextField select label="Responsable" value={draft.owner} onChange={event => setDraft({ ...draft, owner: event.target.value })}><MenuItem value="MINE">Mi cuenta</MenuItem>{(list.value?.canTeam || draft.owner === 'TEAM') && <MenuItem value="TEAM">Equipo autorizado</MenuItem>}</TextField>
      <Button type="submit" startIcon={<Icon name="search" />} disabled={saving}>Aplicar filtros</Button>
    </Box>
    <Typography variant="body2">Aplicado: {CRM_STATES[applied.status]} · {applied.owner === 'MINE' ? 'Mi cuenta' : 'Equipo autorizado'}{applied.query ? ` · ${applied.query}` : ''}.</Typography>
    {list.loading && <LinearProgress aria-label="Consultando seguimientos" />}{list.error && <Alert severity="error" action={<Button onClick={() => setRefresh(value => value + 1)}>Reintentar</Button>}>{list.error}</Alert>}
    {error && <Alert severity="error">{error}</Alert>}{restored.error && <Alert severity="error">{restored.error}</Alert>}{notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}{pendingNotice}
    {list.value?.items.length === 0 && <Typography>No hay seguimientos con estos filtros en la sede seleccionada.</Typography>}
    {Boolean(list.value?.items.length) && <TableContainer tabIndex={0} aria-label="Seguimientos, desplazamiento horizontal disponible"><Table size="small"><TableHead><TableRow>{['Seguimiento', 'Miembro', 'Responsable', 'Vence', 'Estado', 'Detalle'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{list.value.items.map(row => <TableRow key={row.id}><TableCell>{row.title}<Typography variant="body2">{row.code} · {CRM_CATEGORIES[row.category]}</Typography></TableCell><TableCell>{row.memberName}<Typography variant="body2">{row.memberCode || 'Sin código'}</Typography></TableCell><TableCell>{row.ownerName}{row.mine ? ' · mi cuenta' : ''}</TableCell><TableCell>{row.dueDate}{row.status === 'OPEN' && row.dueDate < today && <Typography color="warning.main">Vencido</Typography>}</TableCell><TableCell>{CRM_STATES[row.status]}</TableCell><TableCell><Button startIcon={<Icon name="eye" />} disabled={saving || Boolean(proposal)} onClick={() => setSelected(row.id)}>Ver detalle</Button></TableCell></TableRow>)}</TableBody></Table></TableContainer>}
    {list.value && <Stack direction="row" sx={{ gap: 2, justifyContent: 'space-between' }}><Button disabled={list.loading || saving || applied.page === 0} onClick={() => setApplied(value => ({ ...value, page: value.page - 1 }))}>Anterior</Button><Typography>Página {applied.page + 1} · {list.value.items.length} tareas</Typography><Button disabled={list.loading || saving || !list.value.hasNext} onClick={() => setApplied(value => ({ ...value, page: value.page + 1 }))}>Siguiente</Button></Stack>}
    <Dialog open={creating} onClose={() => !saving && setCreating(false)} fullWidth maxWidth="sm" aria-labelledby="crm-create-title"><DialogTitle id="crm-create-title">Nuevo seguimiento</DialogTitle><DialogContent dividers><Stack sx={{ gap: 2 }}><Typography>Responsable: tu cuenta. No se envían mensajes al miembro.</Typography>
      <Box component="form" onSubmit={search} sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}><TextField label="Buscar miembro por nombre o código" value={query} onChange={event => setQuery(event.target.value)} disabled={locked} slotProps={{ htmlInput: { minLength: 2, maxLength: 80 } }} /><Button type="submit" disabled={locked || candidates.loading} startIcon={<Icon name="search" />}>Buscar miembro</Button></Box>
      {candidates.loading && <LinearProgress aria-label="Buscando miembros" />}{candidates.error && <Alert severity="error">{candidates.error}</Alert>}
      {candidates.query && !candidates.loading && !candidates.error && <Typography variant="body2">Hasta20 coincidencias de «{candidates.query}» en la sede actual.</Typography>}
      <TextField select required label="Miembro del seguimiento" value={fields.clientId || ''} onChange={event => setFields({ ...fields, clientId: event.target.value })} disabled={locked}><MenuItem value="">Selecciona una coincidencia</MenuItem>{candidates.items.map(row => <MenuItem key={row.id} value={row.id}>{row.name} · {row.code || 'Sin código'}</MenuItem>)}</TextField>{form}{error && <Alert severity="error">{error}</Alert>}{pendingNotice}
    </Stack></DialogContent><DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button disabled={saving} onClick={() => { searchController.current?.abort(); setCreating(false); }}>Cerrar</Button><Button variant="contained" disabled={locked || !fields.clientId} startIcon={<Icon name="plus" />} onClick={() => prepare('CREATE')}>Revisar alta</Button></DialogActions></Dialog>
    <Dialog open={Boolean(selected)} onClose={() => !saving && setSelected('')} fullWidth maxWidth="md" aria-labelledby="crm-detail-title"><DialogTitle id="crm-detail-title">Seguimiento · {task?.code || 'Detalle'}</DialogTitle><DialogContent dividers><Stack sx={{ gap: 2 }}>{detail.loading && <LinearProgress />}{detail.error && <Alert severity="error" action={<Button onClick={() => setRefresh(value => value + 1)}>Reintentar detalle</Button>}>{detail.error} El listado sigue disponible.</Alert>}
      {task && <><Typography variant="h6">{task.memberName} · {task.title}</Typography><Typography>{CRM_STATES[task.status]} · Responsable registrado: {task.ownerName}</Typography>{task.canChange ? task.memberAvailable ? form : <><Alert severity="info">El miembro ya no está activo en esta sede. Puedes cancelar la tarea histórica, sin consultar o modificar su ficha actual.</Alert><TextField label="Motivo de cancelación" value={fields.reason || ''} onChange={event => setFields({ ...fields, reason: event.target.value })} disabled={locked} slotProps={{ htmlInput: { minLength: 8, maxLength: 500 } }} /></> : <Alert severity="info">Consulta autorizada. La tarea está cerrada o tu cuenta no permite modificarla.</Alert>}
        {task.canChange && <Stack direction="row" sx={{ gap: 1.5, flexWrap: 'wrap' }}>{task.memberAvailable && <><Button disabled={locked} startIcon={<Icon name="edit" />} onClick={() => prepare('EDIT')}>Revisar edición</Button><Button disabled={locked} startIcon={<Icon name="check-circle" />} onClick={() => prepare('DONE')}>Finalizar</Button></>}<Button disabled={locked} color="error" startIcon={<Icon name="x" />} onClick={() => prepare('CANCEL')}>Cancelar tarea</Button></Stack>}
        <Typography variant="subtitle1">Historial</Typography><TableContainer tabIndex={0}><Table size="small" aria-label="Historial de seguimiento"><TableHead><TableRow>{['Fecha (Lima)', 'Cambio', 'Título / vencimiento', 'Motivo'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{detail.value.history.map(row => <TableRow key={row.revision}><TableCell>{time(row.recordedAt)}</TableCell><TableCell>{labels[row.action]}</TableCell><TableCell>{row.title}<Typography variant="body2">{row.dueDate}</Typography></TableCell><TableCell sx={{ overflowWrap: 'anywhere', maxWidth: 300 }}>{row.reason}</TableCell></TableRow>)}</TableBody></Table></TableContainer>{detail.value.hasMore && <Typography>Se muestran los100 cambios más recientes.</Typography>}
      </>}{error && <Alert severity="error">{error}</Alert>}{notice && <Alert severity="success">{notice}</Alert>}{pendingNotice}
    </Stack></DialogContent><DialogActions sx={{ p: 2 }}><Button disabled={saving} onClick={() => setSelected('')}>Cerrar detalle</Button></DialogActions></Dialog>
    <Dialog open={Boolean(proposal)} onClose={() => !saving && setProposal(null)} fullWidth maxWidth="sm" aria-labelledby="crm-confirm-title"><DialogTitle id="crm-confirm-title">{labels[proposal?.payload.action]}</DialogTitle><DialogContent><Stack sx={{ gap: 2 }}><Typography>{proposal?.payload.title || task?.title}</Typography><Typography>{proposal?.payload.reason}</Typography><Typography>El cambio conserva historial. Cancelar no borra la tarea y ninguna acción envía mensajes o modifica cobros.</Typography>{error && <Alert severity="error">{error}</Alert>}</Stack></DialogContent><DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button disabled={saving} onClick={() => setProposal(null)}>Volver</Button><Button variant="contained" disabled={saving} onClick={() => confirm(pending || proposal)} startIcon={<Icon name="check-circle" />}>{saving ? 'Registrando…' : pending ? 'Recuperar intento' : 'Confirmar cambio'}</Button></DialogActions></Dialog>
    {canReadCampaigns(user) && <CrmCampaignWorkspace scope={scope} />}
  </Stack>;
}
