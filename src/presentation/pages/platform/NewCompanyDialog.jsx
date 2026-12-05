import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { canCreateCompany, isValidRuc, companyCreationPayload, companyCreationIssue, companyFieldLimits, companyFieldLabels, companyCountLimits } from '../../../domain/model/companyOnboarding.js';

export default function NewCompanyDialog({ onClose, onCreated }) {
  const { token, user } = useAuth();
  const { lookupCompanyRucApi, createOrganizationApi, listSaasPlansApi } = useApplicationServices().saasPlatform;
  const [form, setForm] = useState({ruc:'',commercialName:'',city:'',district:'',contactName:'',contactEmail:'',contactPhone:'',branchesCount:1,estimatedMembers:0,requestedPlanCode:'',startTrial:true,contactAuthorized:false});
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [planError, setPlanError] = useState('');
  const [planAttempt, setPlanAttempt] = useState(0);
  const [lookup, setLookup] = useState(null);
  const [looking, setLooking] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const pending = useRef(null);
  const intent = useRef(null);
  const sending = useRef(false);
  const manualName = useRef(false);
  const alive = useRef(true);
  useEffect(()=>{alive.current=true;const controller=new AbortController();setPlanError('');setPlansLoading(true);
    listSaasPlansApi(token).then(rows=>{
      if(controller.signal.aborted)return;
      if(!Array.isArray(rows))throw new Error();
      setPlans(rows.filter(plan=>plan?.isActive===true && plan.code));
    })
    .catch(()=>{if(!controller.signal.aborted)setPlanError('No se pudieron cargar los planes.');})
    .finally(()=>{if(!controller.signal.aborted)setPlansLoading(false);});
    return()=>{controller.abort();pending.current?.abort();alive.current=false;};
  },[token,planAttempt]);
  function change(field, value) {
    if (intent.current) return;
    if (field === 'ruc') {
      pending.current?.abort();
      pending.current = null;
      setLookup(null); setLooking(false); setLookupError('');
      const preserveName = manualName.current;
      setForm(previous => ({ ...previous, ruc: value, commercialName: preserveName ? previous.commercialName : '' }));
    } else {
      if (field === 'commercialName') manualName.current = Boolean(value.trim());
      setForm(previous=>({...previous,[field]:value}));
    }
    setError(null);
  }
  async function consult() {
    if (pending.current || intent.current || !isValidRuc(form.ruc)) return;
    const controller = new AbortController();
    pending.current = controller;
    setLooking(true); setLookupError(''); setLookup(null); setError(null);
    try {
      const result = await lookupCompanyRucApi(form.ruc, controller.signal);
      if (controller.signal.aborted || !alive.current) return;
      const name = result.businessName.length <= companyFieldLimits.commercialName ? result.businessName : '';
      const preserveName = manualName.current;
      setLookup(result);
      setForm(previous => ({ ...previous, commercialName: preserveName ? previous.commercialName : name }));
    }
    catch(failure){if(!controller.signal.aborted&&alive.current)setLookupError(failure.message);}
    finally{if(pending.current===controller&&alive.current){setLooking(false);pending.current=null;}}
  }
  const fiscalReady = lookup?.ruc === form.ruc && lookup.fiscalStatus === 'ACTIVO' && lookup.fiscalCondition === 'HABIDO';
  const issue = (!isValidRuc(form.ruc) && 'Introduce un RUC válido de 11 dígitos.')
    || (looking && 'Consultando el estado fiscal del RUC.')
    || (!lookup && 'Completa la consulta fiscal para continuar.')
    || (!fiscalReady && 'El RUC debe estar ACTIVO y HABIDO para crear la empresa.')
    || (plansLoading && 'Cargando planes disponibles.')
    || (!plans.length && 'Se requiere un plan activo.')
    || companyCreationIssue(form);
  const canSubmit = canCreateCompany(user) && (error ? error.retrySameCommand === true : !issue);
  async function submit(event) {
    event.preventDefault();
    if (sending.current || !canSubmit) return;
    const priorIntent = intent.current;
    sending.current = true;
    setBusy(true); setError(null);
    try{
      const payload = priorIntent || companyCreationPayload({ ...form, requestId: crypto.randomUUID() });
      intent.current = payload;
      const result = await createOrganizationApi(token, payload);
      if (alive.current) onCreated(result);
    } catch (failure) {
      if (!priorIntent && !failure.retrySameCommand) intent.current = null;
      if (alive.current) setError(failure);
    } finally {
      sending.current = false;
      if (alive.current) setBusy(false);
    }
  }
  const locked=busy || Boolean(intent.current);
  return <Dialog open onClose={busy?undefined:onClose} fullWidth maxWidth="md" aria-labelledby="new-company-title">
    <DialogTitle id="new-company-title">Nueva empresa</DialogTitle>
    <Box component="form" onSubmit={submit} sx={{ display:'flex', flexDirection:'column', minHeight:0 }}>
      <DialogContent dividers><Stack sx={{gap:2}}>
        <Typography variant="body2">Registra la empresa y su contacto administrador. Las sedes se configuran después, dentro de su empresa.</Typography>
        <Stack direction={{xs:'column',sm:'row'}} sx={{gap:2,alignItems:{sm:'flex-start'}}}>
          <TextField
            label="RUC"
            value={form.ruc}
            required
            disabled={locked}
            fullWidth
            onChange={e=>change('ruc',e.target.value.replace(/[^0-9]/g, '').slice(0, 11))}
            onBlur={()=>{if(!lookup && !lookupError && isValidRuc(form.ruc))consult();}}
            slotProps={{htmlInput:{maxLength:11,inputMode:'numeric',pattern:'[0-9]{11}'}}}
          />
          <Button variant="outlined" disabled={locked||looking||!isValidRuc(form.ruc)} onClick={consult} sx={{flexShrink:0,minHeight:44}}>{looking?'Consultando…':'Consultar RUC'}</Button>
        </Stack>
        {lookupError && <Alert severity="error">{lookupError}</Alert>}
        {lookup&&<Alert severity={lookup.fiscalStatus==='ACTIVO'&&lookup.fiscalCondition==='HABIDO'?'success':'warning'}><Typography sx={{overflowWrap:'anywhere'}}>{lookup.businessName}</Typography><Typography variant="body2">{lookup.address || 'Dirección no informada'}</Typography><Typography variant="caption">{lookup.fiscalStatus} · {lookup.fiscalCondition}</Typography></Alert>}
        <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'1fr 1fr'},gap:2}}>
          {['commercialName','city','district','contactName','contactEmail','contactPhone'].map(field=><TextField key={field} label={companyFieldLabels[field]} type={field==='contactEmail'?'email':'text'} required fullWidth disabled={locked} value={form[field]} onChange={e=>change(field,e.target.value)} slotProps={{htmlInput:{maxLength:companyFieldLimits[field]}}}/>)}
          <TextField label="Sedes estimadas" type="number" required disabled={locked} value={form.branchesCount} onChange={e=>change('branchesCount',e.target.value)} slotProps={{htmlInput:companyCountLimits.branchesCount}}/>
          <TextField label="Socios estimados" type="number" required disabled={locked} value={form.estimatedMembers} onChange={e=>change('estimatedMembers',e.target.value)} slotProps={{htmlInput:companyCountLimits.estimatedMembers}}/>
          <TextField select label="Plan solicitado" required disabled={locked||!plans.length} value={form.requestedPlanCode} onChange={e=>change('requestedPlanCode',e.target.value)}>{plans.map(plan=><MenuItem key={plan.code} value={plan.code}>{plan.name||plan.code}</MenuItem>)}</TextField>
        </Box>
        {planError&&<Alert severity="error" action={<Button onClick={()=>setPlanAttempt(n=>n+1)}>Reintentar</Button>}>{planError}</Alert>}
        {!plansLoading && !planError && !plans.length && <Alert severity="warning">No hay planes activos disponibles.</Alert>}
        <FormControlLabel control={<Checkbox disabled={locked} checked={form.startTrial} onChange={e=>change('startTrial',e.target.checked)}/>} label="Iniciar período de prueba del plan"/>
        <FormControlLabel control={<Checkbox disabled={locked} checked={form.contactAuthorized} onChange={e=>change('contactAuthorized',e.target.checked)}/>} label="Autorizo a este contacto a administrar esta empresa"/>
        <Alert severity="info">El contacto recibirá un enlace de activación para aceptar las condiciones y crear su contraseña. Esto no publica el gimnasio ni activa cobros reales.</Alert>
      </Stack></DialogContent>
      <DialogActions disableSpacing sx={{ px:{xs:2,sm:3}, py:2, gap:1.5, flexWrap:'wrap' }}>
        {error && <Alert severity="error" sx={{ flexBasis:'100%' }}>{error.message}</Alert>}
        {error?.retrySameCommand && <Typography variant="body2" sx={{ flexBasis:'100%' }}>El reintento conserva la referencia y los datos de esta operación. También puedes cerrar y consultar Empresas y sedes.</Typography>}
        {!locked && !error && issue && <Typography id="new-company-progress" aria-live="polite" variant="body2" color="text.secondary" sx={{ flexBasis:'100%' }}>{issue}</Typography>}
        <Button onClick={onClose} disabled={busy} sx={{ minHeight:44 }}>{error ? 'Cerrar' : 'Cancelar'}</Button>
        <Button type="submit" variant="contained" disabled={busy || !canSubmit} aria-describedby={!locked && !error && issue ? 'new-company-progress' : undefined} sx={{ minHeight:44 }}>{busy?'Creando…':error?.retrySameCommand?'Reintentar operación':'Crear empresa'}</Button>
      </DialogActions>
    </Box>
  </Dialog>;
}
