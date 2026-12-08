import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress,
  MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { trainingSpacePayload } from '../../../domain/model/trainingSpace.js';

export default function TrainingSpacesPanel({ organizationId, branchId, token, canManage, onSpaces }) {
  const service = useApplicationServices().trainingSpace;
  const [spaces, setSpaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState(null);
  const [proposal, setProposal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [refreshRequired, setRefreshRequired] = useState(false);
  const request = useRef(null);
  const saveGuard = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(Boolean(organizationId && branchId && token)); setError(''); setSpaces([]); onSpaces([]); setRefreshRequired(false);
    if (organizationId && branchId && token) {
      service.list(organizationId, branchId, token, controller.signal).then(values => {
        if (!controller.signal.aborted) { setSpaces(values); onSpaces(values.filter(space => space.status === 'ACTIVO')); }
      }).catch(failure => { if (!controller.signal.aborted) setError(failure.message); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }
    return () => { controller.abort(); request.current?.abort(); };
  }, [organizationId, branchId, token, service, onSpaces, attempt]);

  function open(space = null) {
    setError(''); setNotice(''); setProposal(null);
    setForm({ existing: space, name: space?.name || '', capacity: String(space?.capacity || 20), status: space?.status || 'ACTIVO' });
  }

  function prepare(event) {
    event.preventDefault();
    try { trainingSpacePayload(form, form.existing); setProposal({ ...form }); }
    catch (failure) { setError(failure.message); }
  }

  async function save() {
    if (!proposal || saveGuard.current || !canManage || refreshRequired) return;
    saveGuard.current = true;
    const controller = new AbortController(); request.current = controller; setSaving(true); setError('');
    try {
      const result = await service.save(organizationId, branchId, proposal, proposal.existing, token, controller.signal);
      if (!controller.signal.aborted) {
        const values = [...spaces.filter(space => space.id !== result.id), result].sort((a, b) => a.name.localeCompare(b.name, 'es'));
        setSpaces(values); onSpaces(values.filter(space => space.status === 'ACTIVO'));
        setForm(null); setProposal(null); setNotice(`Espacio «${result.name}» guardado con código ${result.code}.`);
      }
    } catch (failure) {
      if (!controller.signal.aborted) { setError(failure.message); setProposal(null); setRefreshRequired(true); }
    } finally { saveGuard.current = false; if (!controller.signal.aborted) setSaving(false); }
  }

  return <Card variant="outlined"><CardContent sx={{ p: { xs: 2, md: 3 } }}>
    <Stack sx={{ gap: 2.5 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between', alignItems: { sm: 'center' } }}>
        <div><Typography variant="h6" component="h2">Espacios de entrenamiento</Typography>
          <Typography variant="body2" color="text.secondary">Salas de la sede seleccionada y su aforo. Al publicar una clase, puedes elegir un espacio disponible.</Typography></div>
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
          <Button onClick={() => { setForm(null); setProposal(null); setAttempt(value => value + 1); }} startIcon={<Icon name="refresh" size={16} />} disabled={loading || saving}>Actualizar</Button>
          {canManage && <Button variant="outlined" onClick={() => open()} startIcon={<Icon name="plus" size={16} />} disabled={loading || saving || refreshRequired || Boolean(error)}>Nuevo espacio</Button>}
        </Stack>
      </Stack>
      {!organizationId || !branchId ? <Alert severity="info">Selecciona una empresa y una sede para consultar sus espacios.</Alert>
        : loading ? <LinearProgress aria-label="Consultando espacios de entrenamiento" /> : <>
          {error && <Alert severity="error">{error}</Alert>}
          {notice && <Alert severity="success">{notice}</Alert>}
          {refreshRequired && <Alert severity="warning">Actualiza el listado antes de repetir una operación. No reenviamos altas automáticamente.</Alert>}
          {!error && !spaces.length && <Typography color="text.secondary">Todavía no hay espacios registrados. Puedes conservar las clases sin sala asignada.</Typography>}
          <Stack component="ul" sx={{ listStyle: 'none', p: 0, m: 0, gap: 2 }}>{spaces.map(space => <Stack component="li" key={space.id}
            direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between', borderBottom: 1, borderColor: 'divider', pb: 2 }}>
            <div><Typography component="h3" fontWeight={600}>{space.name}</Typography><Typography variant="body2" color="text.secondary">{space.code} · Aforo: {space.capacity} personas</Typography></div>
            <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}><Chip label={space.status === 'ACTIVO' ? 'Activo' : 'Inactivo'} size="small" />
              {canManage && <Button startIcon={<Icon name="edit" size={16} />} onClick={() => open(space)} disabled={saving || refreshRequired}>Editar</Button>}</Stack>
          </Stack>)}</Stack>
        </>}
    </Stack>
    <Dialog open={Boolean(form)} onClose={() => { if (!saving) { setForm(null); setProposal(null); } }} fullWidth maxWidth="sm" aria-labelledby="training-space-editor-title">
      <DialogTitle id="training-space-editor-title">{proposal ? 'Confirmar espacio' : form?.existing ? 'Editar espacio' : 'Nuevo espacio'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {refreshRequired && <Alert severity="warning" sx={{ mb: 2 }}>Cierra este formulario y actualiza el listado antes de continuar.</Alert>}
        {form && (proposal ? <Stack sx={{ gap: 2 }}>
          <Typography>{proposal.name} · Aforo de {proposal.capacity} personas</Typography>
          <Typography>{proposal.existing ? `Código: ${proposal.existing.code}. Estado: ${proposal.status === 'ACTIVO' ? 'Activo' : 'Inactivo'}.` : 'El código corto se genera al registrar el espacio.'}</Typography>
          <Typography variant="body2" color="text.secondary">El cambio solo afecta a la sede seleccionada y queda auditado. No puedes desactivar ni reducir el aforo si existen clases pendientes incompatibles.</Typography>
        </Stack> : <Stack component="form" id="training-space-form" onSubmit={prepare} sx={{ gap: 2.5, pt: 1 }}>
          {form.existing && <Typography variant="body2">Código: {form.existing.code}</Typography>}
          <TextField label="Nombre del espacio" required value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} slotProps={{ htmlInput: { maxLength: 100 } }} disabled={saving || refreshRequired} />
          <TextField label="Aforo de personas" required value={form.capacity} onChange={event => { if (/^\d{0,4}$/.test(event.target.value)) setForm({ ...form, capacity: event.target.value }); }}
            slotProps={{ htmlInput: { inputMode: 'numeric', pattern: '[0-9]*', maxLength: 4 } }} helperText="Entre 1 y 1000, sin superar el aforo de la sede." disabled={saving || refreshRequired} />
          {form.existing && <TextField select label="Estado del espacio" value={form.status} onChange={event => setForm({ ...form, status: event.target.value })} disabled={saving || refreshRequired}>
            <MenuItem value="ACTIVO">Activo</MenuItem><MenuItem value="INACTIVO">Inactivo</MenuItem>
          </TextField>}
        </Stack>)}
      </DialogContent>
      <DialogActions sx={{ p: 2, gap: 1, flexWrap: 'wrap' }}>
        <Button onClick={() => { setForm(null); setProposal(null); }} disabled={saving}>Cancelar</Button>
        {proposal ? <Button variant="contained" startIcon={<Icon name="check-circle" size={16} />} onClick={save} disabled={saving || refreshRequired}>{saving ? 'Guardando…' : 'Confirmar cambio'}</Button>
          : <Button type="submit" form="training-space-form" variant="contained" startIcon={<Icon name="check-circle" size={16} />} disabled={saving || refreshRequired}>Revisar y guardar</Button>}
      </DialogActions>
    </Dialog>
  </CardContent></Card>;
}
