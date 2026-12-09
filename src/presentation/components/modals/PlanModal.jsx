import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../common/Icons.jsx';
import { PLAN_ACCESS_MODES, readPlanAccessTerms, planAccessTermsPayload, planAccessDescription } from '../../../domain/model/planAccessTerms.js';
import { validatePlanInputs } from '../../../domain/model/validation/planValidator.js';

export default function PlanModal({ plan, token, organizationId, onClose, onSuccess }) {
  const { updateExistingPlan, createNewPlan } = useApplicationServices().plan;
  let initialTerms;
  try { initialTerms = readPlanAccessTerms(plan?.accessTerms); } catch { initialTerms = null; }
  const [values, setValues] = useState({ name: plan?.name || '', pricePen: String(plan?.pricePen ?? ''), durationDays: String(plan?.durationDays ?? 30),
    description: plan?.description || '', benefits: plan?.benefits || '', conditions: plan?.conditions || '',
    mode: initialTerms?.mode || '', maxMembers: String(initialTerms?.maxMembers ?? 1), includedSessions: String(initialTerms?.includedSessions ?? '') });
  const [proposal, setProposal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const guard = useRef(false), active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const change = key => event => setValues(current => ({ ...current, [key]: event.target.value }));
  const digits = (key, maxLength) => event => {
    if (new RegExp(`^\\d{0,${maxLength}}$`).test(event.target.value)) setValues(current => ({ ...current, [key]: event.target.value }));
  };
  const disabled = busy || uncertain || !initialTerms;

  function review(event) {
    event.preventDefault(); if (guard.current || disabled) return; setError('');
    try {
      const errors = validatePlanInputs(values.name, values.durationDays, values.pricePen);
      if (errors.length) throw new Error(errors.join(' '));
      const accessTerms = planAccessTermsPayload({ mode: values.mode, maxMembers: values.maxMembers, includedSessions: values.mode === 'SESSIONS' ? values.includedSessions : null });
      setProposal({ name: values.name.trim(), pricePen: Number(values.pricePen), durationDays: Number(values.durationDays),
        description: values.description.trim(), benefits: values.benefits.trim(), conditions: values.conditions.trim(), accessTerms,
        ...(plan ? { expectedVersion: plan.version } : {}) });
    } catch (failure) { setError(failure.message); }
  }
  async function save() {
    if (!proposal || guard.current || disabled) return;
    guard.current = true; setBusy(true); setError('');
    try {
      const result = plan ? await updateExistingPlan(plan.id, proposal, token, organizationId) : await createNewPlan(proposal, token, organizationId);
      if (active.current) onSuccess(result);
    } catch (failure) {
      if (active.current) { setError(failure.message || 'No pudimos confirmar el guardado.'); setUncertain(true); }
    } finally { guard.current = false; if (active.current) setBusy(false); }
  }
  return <Dialog open onClose={() => { if (!busy) onClose(); }} fullWidth maxWidth="sm" aria-labelledby="plan-modal-title">
    <DialogTitle id="plan-modal-title">{proposal ? 'Confirmar condiciones del plan' : plan ? 'Editar plan de membresía' : 'Nuevo plan de membresía'}</DialogTitle>
    <DialogContent><Stack sx={{ gap: 2.5, pt: 1 }}>
      <Typography variant="body2" color="text.secondary">{plan ? 'La actualización crea una versión y conserva las condiciones de los períodos ya comprados.' : 'Define el precio en soles, la vigencia y quién puede usar el plan.'}</Typography>
      {!initialTerms && <Alert severity="error">No se pudieron interpretar las condiciones actuales. Cierra y actualiza el catálogo antes de editar.</Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      {uncertain && <Alert severity="warning">Cierra y consulta el catálogo antes de repetir el alta o el cambio. No reenviamos operaciones automáticamente.</Alert>}
      {proposal ? <Stack sx={{ gap: 2 }}>
        <Typography variant="h6">{proposal.name}</Typography><Typography>{planAccessDescription(proposal.accessTerms)}</Typography>
        <Typography>{new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(proposal.pricePen)} por período de {proposal.durationDays} días</Typography>
        <Typography variant="body2" color="text.secondary">{proposal.accessTerms.mode === 'FAMILY' ? 'El precio corresponde al grupo. Los beneficiarios se registran después de contratar, con ficha propia y consentimiento. No se transfieren plazas a personas distintas durante el período.'
          : proposal.accessTerms.mode === 'STUDENT' ? 'Se exigirá acreditación estudiantil verificada antes de cobrar; debe cubrir todo el período.'
          : proposal.accessTerms.mode === 'SESSIONS' ? 'Se consume una sesión por asistencia diaria registrada. Reservar clase no consume. Las sesiones no utilizadas caducan al vencer el período.'
          : proposal.accessTerms.mode === 'CORPORATE' ? 'El precio corresponde al contrato con pago centralizado. Cada beneficiario se nomina por período con consentimiento; el pagador no obtiene acceso automáticamente.'
          : 'El acceso corresponde a una sola persona durante la vigencia del período.'}</Typography>
        <Typography variant="body2" color="text.secondary">Crear o editar un plan no cobra dinero ni modifica compras anteriores.</Typography>
      </Stack> : <Stack component="form" id="plan-editor-form" onSubmit={review} sx={{ gap: 2.5 }}>
        <TextField id="plan-name" label="Nombre del plan" required value={values.name} onChange={change('name')} disabled={disabled} slotProps={{ htmlInput: { maxLength: 120 } }} autoFocus />
        <TextField select label="Modalidad de acceso" required value={values.mode} disabled={disabled} onChange={event => setValues(current => ({ ...current,
          mode: event.target.value, maxMembers: event.target.value === 'FAMILY' ? '2' : '1', includedSessions: event.target.value === 'SESSIONS' ? '10' : '' }))}>
          {PLAN_ACCESS_MODES.map(mode => <MenuItem value={mode.value} key={mode.value}>{mode.label}</MenuItem>)}
        </TextField>
        {values.mode === 'FAMILY' && <TextField label="Máximo de personas incluido titular" required value={values.maxMembers} onChange={digits('maxMembers', 2)} disabled={disabled}
          slotProps={{ htmlInput: { inputMode: 'numeric', pattern: '[0-9]*', maxLength: 2 } }} helperText="De 2 a 20 personas distintas por período, todas de la misma sede." />}
        {values.mode === 'CORPORATE' && <TextField label="Máximo de beneficiarios nominados" required value={values.maxMembers} onChange={digits('maxMembers', 3)} disabled={disabled}
          slotProps={{ htmlInput: { inputMode: 'numeric', pattern: '[0-9]*', maxLength: 3 } }} helperText="De 1 a 200 personas por período y sede. El pagador necesita una nominación propia para acceder." />}
        {values.mode === 'SESSIONS' && <TextField label="Sesiones incluidas por período" required value={values.includedSessions} onChange={digits('includedSessions', 5)} disabled={disabled}
          slotProps={{ htmlInput: { inputMode: 'numeric', pattern: '[0-9]*', maxLength: 5 } }} helperText="De 1 a 10000 asistencias; una sesión por día registrado." />}
        {values.mode === 'STUDENT' && <Alert severity="info">La condición de estudiante se verifica en la ficha del socio. Consultar su DNI no acredita estudios.</Alert>}
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2 }}>
          <TextField id="plan-price" label="Precio por período (PEN)" required value={values.pricePen} disabled={disabled} fullWidth
            onChange={event => { if (/^\d{0,10}(\.\d{0,2})?$/.test(event.target.value)) setValues(current => ({ ...current, pricePen: event.target.value })); }}
            slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 13 } }} />
          <TextField id="plan-duration" label="Vigencia en días consecutivos" required value={values.durationDays} onChange={digits('durationDays', 6)} disabled={disabled} fullWidth
            slotProps={{ htmlInput: { inputMode: 'numeric', pattern: '[0-9]*', maxLength: 6 } }} />
        </Stack>
        <TextField select label="Vigencia habitual" value={['1','30','90','180','365'].includes(values.durationDays) ? values.durationDays : 'custom'} disabled={disabled}
          onChange={event => { if (event.target.value !== 'custom') setValues(current => ({ ...current, durationDays: event.target.value })); }}>
          <MenuItem value="1">Diario · 1 día</MenuItem><MenuItem value="30">Mensual · 30 días</MenuItem><MenuItem value="90">Trimestral · 90 días</MenuItem>
          <MenuItem value="180">Semestral · 180 días</MenuItem><MenuItem value="365">Anual · 365 días</MenuItem><MenuItem value="custom">Personalizada</MenuItem>
        </TextField>
        <Typography variant="body2" color="text.secondary">La vigencia se aplica también a los paquetes de sesiones. Los planes mensuales duran exactamente 30 días.</Typography>
        <TextField id="plan-description" label="Descripción" value={values.description} onChange={change('description')} disabled={disabled} slotProps={{ htmlInput: { maxLength: 500 } }} />
        <TextField id="plan-benefits" label="Beneficios" multiline minRows={2} value={values.benefits} onChange={change('benefits')} disabled={disabled} slotProps={{ htmlInput: { maxLength: 1000 } }} />
        <TextField id="plan-conditions" label="Condiciones y restricciones" multiline minRows={2} value={values.conditions} onChange={change('conditions')} disabled={disabled} slotProps={{ htmlInput: { maxLength: 1000 } }} />
      </Stack>}
    </Stack></DialogContent>
    <DialogActions sx={{ p: 2.5, gap: 1, flexWrap: 'wrap' }}>
      <Button onClick={onClose} disabled={busy}>Cancelar</Button>
      {proposal && <Button onClick={() => setProposal(null)} disabled={disabled}>Volver al formulario</Button>}
      {proposal ? <Button variant="contained" onClick={save} disabled={disabled} startIcon={<Icon name="check-circle" size={16} />}>{busy ? 'Guardando…' : 'Confirmar plan'}</Button>
        : <Button type="submit" form="plan-editor-form" variant="contained" disabled={disabled} startIcon={<Icon name={plan ? 'edit' : 'plus'} size={16} />}>Revisar condiciones</Button>}
    </DialogActions>
  </Dialog>;
}
