import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, LinearProgress, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { CAMPAIGN_SEGMENTS, CAMPAIGN_STATES, campaignCommand, campaignStorageKey, restoreCampaignCommand } from '../../../domain/model/crmCampaign.js';

const initial = () => ({ title: '', message: '', segment: 'ALL', expiresOn: '', reason: '' });
const actions = { CREATE: 'Crear borrador', EDIT: 'Guardar borrador', PUBLISH: 'Publicar en la app', CANCEL: 'Cancelar campaña' };
const READ_ONLY_MESSAGE = 'La consulta actual solo permite leer campañas. Cierra el panel o revisa los permisos de esta sede.';
const time = value => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));

export default function CrmCampaignWorkspace({ scope }) {
  const { token, user } = useAuth(), { campaigns: service, uiPreferences, config } = useApplicationServices();
  const context = useMemo(() => ({ organizationId: scope.organizationId, branchId: scope.branchId }), [scope.organizationId, scope.branchId]);
  const [page, setPage] = useState(0), [reload, setReload] = useState(0), [list, setList] = useState({ loading: true, value: null, error: '' });
  const [selected, setSelected] = useState(''), [detail, setDetail] = useState({ loading: false, value: null, error: '' }), [creating, setCreating] = useState(false);
  const [fields, setFields] = useState(initial), [audience, setAudience] = useState({ loading: false, value: null, error: '' }), [proposal, setProposal] = useState(null);
  const [saving, setSaving] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [restored] = useState(() => { try { const key = campaignStorageKey(user?.id || user?.accountId, context, config.apiBaseUrl), raw = uiPreferences.readTabSetting(key); return { key, command: raw ? restoreCampaignCommand(JSON.parse(raw), context) : null }; } catch { return { key: null, error: 'No pudimos recuperar el intento guardado. Consulta el historial antes de otra publicación.' }; } });
  const [pending, setPending] = useState(restored.command), mounted = useRef(true), guard = useRef(false);
  const row = detail.value?.campaign, locked = saving || Boolean(pending) || Boolean(restored.error), editable = creating || detail.value?.canManage && row?.status === 'DRAFT';
  const canPrepare = Boolean(creating ? list.value?.canManage : detail.value?.canManage);
  const formLocked = locked || !canPrepare;
  const maxExpiry = list.value?.today ? new Date(Date.parse(list.value.today) + 90 * 86400000).toISOString().slice(0, 10) : undefined;
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController(); setList({ loading: true, value: null, error: '' });
    Promise.resolve().then(() => service.list(context, page, token, controller.signal)).then(value => { if (!controller.signal.aborted) setList({ loading: false, value, error: '' }); }).catch(failure => { if (!controller.signal.aborted) setList({ loading: false, value: null, error: failure.message }); });
    return () => controller.abort();
  }, [context, service, token, page, reload]);
  useEffect(() => {
    setAudience({ loading: false, value: null, error: '' }); if (!selected) return;
    const controller = new AbortController(); setDetail({ loading: true, value: null, error: '' });
    Promise.resolve().then(() => service.detail(context, selected, token, controller.signal)).then(value => { if (!controller.signal.aborted) { setDetail({ loading: false, value, error: '' }); setFields({ ...value.campaign, reason: '' }); } }).catch(failure => { if (!controller.signal.aborted) setDetail({ loading: false, value: null, error: failure.message }); });
    return () => controller.abort();
  }, [context, selected, service, token, reload]);
  useEffect(() => { setAudience({ loading: false, value: null, error: '' }); }, [fields.segment]);
  const previewId = useRef(0);
  useEffect(() => () => { previewId.current += 1; }, []);
  async function preview() {
    const request = ++previewId.current, segment = fields.segment; setAudience({ loading: true, value: null, error: '' });
    try { const value = await service.preview(context, segment, token); if (mounted.current && request === previewId.current) setAudience({ loading: false, value: { ...value, segment }, error: '' }); }
    catch (failure) { if (mounted.current && request === previewId.current) setAudience({ loading: false, value: null, error: failure.message }); }
  }
  function prepare(action) {
    if (locked) return; setError('');
    if (!canPrepare) { setError(READ_ONLY_MESSAGE); return; }
    if (action === 'PUBLISH' && (!audience.value || audience.value.segment !== row?.segment || audience.value.eligibleCount === 0 || audience.value.exceedsLimit)) { setError('Consulta primero una audiencia consentida de 1 a 250 socios para el borrador guardado.'); return; }
    try { setProposal(campaignCommand(context, action === 'CREATE' ? null : row, { ...fields, action }, globalThis.crypto.randomUUID(), list.value?.today)); } catch (failure) { setError(failure.message); }
  }
  async function confirm(value) {
    if (!value || guard.current || !restored.key) return;
    if (!pending && !canPrepare) { setError(READ_ONLY_MESSAGE); setProposal(null); return; }
    try { uiPreferences.writeTabSetting(restored.key, JSON.stringify(value)); } catch { setError('No pudimos conservar el intento. No se envió la operación.'); return; }
    guard.current = true; setSaving(true); setPending(value); setError('');
    try {
      const result = await service.command(context, value, token); if (!mounted.current) return;
      uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setCreating(false); setSelected(result.campaignId); setReload(number => number + 1);
      setNotice(value.payload.action === 'PUBLISH' ? 'Publicación registrada en la app para la audiencia consentida. No acredita lectura ni envío de push, correo o WhatsApp.' : 'Cambio de campaña registrado con historial.');
    } catch (failure) {
      if (!mounted.current) return;
      if ([400, 409].includes(failure.status) && !failure.uncertain) { try { uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setReload(number => number + 1); } catch { setError('Conserva el intento y consulta el historial antes de otra operación.'); return; } }
      setError(failure.message || 'Recupera el mismo intento antes de otra operación.');
    } finally { guard.current = false; if (mounted.current) setSaving(false); }
  }
  return <Stack component="section" sx={{ gap: 2.5, minWidth: 0 }} aria-labelledby="campaign-title">
    <Divider /><Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between' }}><Box><Typography id="campaign-title" variant="h5">Campañas en la app</Typography><Typography variant="body2">Solo socios que aceptaron novedades en esta sede. El consentimiento de puntos o WhatsApp no lo reemplaza.</Typography></Box><Button startIcon={<Icon name="plus" />} variant="contained" disabled={locked || !list.value?.canManage} onClick={() => { previewId.current += 1; setSelected(''); setDetail({ loading: false, value: null, error: '' }); setFields({ ...initial(), expiresOn: list.value.today }); setCreating(true); setAudience({ loading: false, value: null, error: '' }); setError(''); }}>Nuevo borrador</Button></Stack>
    {list.loading && <LinearProgress aria-label="Consultando campañas" />}{list.error && <Alert severity="error" action={<Button onClick={() => setReload(value => value + 1)}>Reintentar lista</Button>}>{list.error}</Alert>}
    {(creating && list.value && !list.value.canManage || selected && detail.value && !detail.value.canManage) && <Alert severity="info">{READ_ONLY_MESSAGE}</Alert>}
    {error && <Alert severity="error">{error}</Alert>}{restored.error && <Alert severity="error">{restored.error}</Alert>}{notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
    {pending && <Alert severity="warning" action={<Button disabled={saving} startIcon={<Icon name="refresh" />} onClick={() => confirm(pending)}>Recuperar intento</Button>}>{actions[pending.payload.action]} pendiente. No registres otra operación hasta confirmar el resultado.</Alert>}
    {list.value?.items.length === 0 && <Typography>No hay campañas en esta sede. Un gerente autorizado puede preparar un borrador.</Typography>}
    {Boolean(list.value?.items.length) && <TableContainer tabIndex={0} aria-label="Campañas, desplazamiento horizontal disponible"><Table size="small"><TableHead><TableRow>{['Campaña', 'Audiencia', 'Caduca (Lima)', 'Estado', 'Detalle'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{list.value.items.map(item => <TableRow key={item.id}><TableCell>{item.title}<Typography variant="body2">{item.code}</Typography></TableCell><TableCell>{CAMPAIGN_SEGMENTS[item.segment]}<Typography variant="body2">{item.recipientCount} destinatarios al publicar · no son lecturas</Typography></TableCell><TableCell>{item.expiresOn}</TableCell><TableCell>{item.status === 'PUBLISHED' && item.expiresOn < list.value.today ? 'Caducada · publicación conservada' : CAMPAIGN_STATES[item.status]}</TableCell><TableCell><Button startIcon={<Icon name="eye" />} disabled={locked} onClick={() => { previewId.current += 1; setCreating(false); setSelected(item.id); setError(''); }}>Ver detalle</Button></TableCell></TableRow>)}</TableBody></Table></TableContainer>}
    {list.value && <Stack direction="row" sx={{ gap: 2, justifyContent: 'space-between' }}><Button disabled={list.loading || page === 0 || saving} onClick={() => setPage(value => value - 1)}>Anterior</Button><Typography>Página {page + 1}</Typography><Button disabled={list.loading || !list.value.hasNext || saving} onClick={() => setPage(value => value + 1)}>Siguiente</Button></Stack>}
    {(creating || selected) && <Box sx={{ p: { xs: 2, md: 3 }, border: 1, borderColor: 'divider', borderRadius: 2 }}><Stack sx={{ gap: 2 }}>
      <Stack direction="row" sx={{ gap: 2, justifyContent: 'space-between', flexWrap: 'wrap' }}><Typography variant="h6">{creating ? 'Nuevo borrador' : row?.title || 'Detalle de campaña'}</Typography><Button disabled={saving} onClick={() => { previewId.current += 1; setCreating(false); setSelected(''); }}>Cerrar panel</Button></Stack>
      {detail.loading && <LinearProgress />}{detail.error && <Alert severity="error" action={<Button onClick={() => setReload(value => value + 1)}>Reintentar detalle</Button>}>{detail.error} El listado sigue disponible.</Alert>}
      {(creating || row) && <>
        {editable ? <><TextField required label="Título" value={fields.title} disabled={formLocked} onChange={event => setFields({ ...fields, title: event.target.value })} slotProps={{ htmlInput: { minLength: 8, maxLength: 100 } }} /><TextField required multiline minRows={3} label="Mensaje en texto simple" value={fields.message} disabled={formLocked} onChange={event => setFields({ ...fields, message: event.target.value })} slotProps={{ htmlInput: { minLength: 10, maxLength: 1000 } }} helperText="No incluyas documentos, datos de salud, contactos personales o promesas no verificadas." /><TextField select label="Audiencia" value={fields.segment} disabled={formLocked} onChange={event => { previewId.current += 1; setFields({ ...fields, segment: event.target.value }); }}>{Object.entries(CAMPAIGN_SEGMENTS).map(([id, label]) => <MenuItem key={id} value={id}>{label}</MenuItem>)}</TextField><TextField type="date" required label="Caducidad al terminar el día (Lima)" value={fields.expiresOn} disabled={formLocked} onChange={event => setFields({ ...fields, expiresOn: event.target.value })} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: list.value?.today, max: maxExpiry } }} /></> : <><Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{row.message}</Typography><Typography>{CAMPAIGN_SEGMENTS[row.segment]} · Caduca {row.expiresOn}</Typography></>}
        {(creating || detail.value?.canManage && row.status !== 'CANCELLED') && <TextField required label="Motivo de la operación" value={fields.reason} disabled={formLocked} onChange={event => setFields({ ...fields, reason: event.target.value })} slotProps={{ htmlInput: { minLength: 8, maxLength: 300 } }} helperText="8–300 caracteres; se conserva en el historial." />}
        {editable && <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap' }}><Button disabled={formLocked} startIcon={<Icon name="edit" />} onClick={() => prepare(creating ? 'CREATE' : 'EDIT')}>Revisar borrador</Button><Button disabled={formLocked || audience.loading} startIcon={<Icon name="search" />} onClick={preview}>Consultar audiencia</Button></Stack>}
        {audience.loading && <LinearProgress />}{audience.error && <Alert severity="error">{audience.error}</Alert>}{audience.value && <Alert severity={audience.value.exceedsLimit ? 'warning' : 'info'}>{audience.value.exceedsLimit ? 'Más de 250 socios: este lote no puede publicarse.' : `${audience.value.eligibleCount} socios elegibles al consultar.`} Revisión {time(audience.value.checkedAt)} (Lima). Al publicar se comprueba nuevamente; no se muestran contactos.</Alert>}
        {!creating && detail.value?.canManage && row.status !== 'CANCELLED' && <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap' }}>{row.status === 'DRAFT' && <Button variant="contained" disabled={formLocked || !audience.value || audience.value.exceedsLimit || audience.value.eligibleCount === 0 || fields.title !== row.title || fields.message !== row.message || fields.segment !== row.segment || fields.expiresOn !== row.expiresOn} startIcon={<Icon name="check-circle" />} onClick={() => prepare('PUBLISH')}>Revisar publicación</Button>}<Button color="error" disabled={formLocked} startIcon={<Icon name="x" />} onClick={() => prepare('CANCEL')}>Cancelar campaña</Button></Stack>}
        {row && <><Divider /><Typography variant="subtitle1">Historial de campaña</Typography>{detail.value.history.map(event => <Box key={event.revision}><Typography>{actions[event.action]} · {time(event.recordedAt)} (Lima)</Typography><Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{event.reason}</Typography></Box>)}{detail.value.hasMore && <Typography>Se muestran los 100 cambios más recientes.</Typography>}</>}
      </>}
    </Stack></Box>}
    <Dialog open={Boolean(proposal)} onClose={() => !saving && setProposal(null)} fullWidth maxWidth="sm" aria-labelledby="campaign-confirm"><DialogTitle id="campaign-confirm">{actions[proposal?.payload.action]}</DialogTitle><DialogContent><Stack sx={{ gap: 2 }}><Typography>{proposal?.payload.title || row?.title}</Typography><Typography>{proposal?.payload.reason}</Typography><Typography>La publicación solo aparece dentro de la app para la audiencia consentida. No envía push, correos o WhatsApp. Cancelar retira la visibilidad y conserva el historial.</Typography>{error && <Alert severity="error">{error}</Alert>}</Stack></DialogContent><DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button disabled={saving} onClick={() => setProposal(null)}>Volver</Button><Button variant="contained" disabled={saving || !pending && !canPrepare} startIcon={<Icon name="check-circle" />} onClick={() => confirm(pending || proposal)}>{saving ? 'Registrando…' : pending ? 'Recuperar intento' : 'Confirmar operación'}</Button></DialogActions></Dialog>
  </Stack>;
}
