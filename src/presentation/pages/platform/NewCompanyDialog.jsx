import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { canCreateCompany, isValidRuc, companyCreationPayload, companyFieldLimits, companyCountLimits } from '../../../domain/model/companyOnboarding.js';

export default function NewCompanyDialog({ onClose, onCreated }) {
  const { token, user } = useAuth();
  const { lookupCompanyRucApi, createOrganizationApi, listSaasPlansApi } = useApplicationServices().saasPlatform;
  const [form, setForm] = useState({ruc:'',commercialName:'',city:'',district:'',contactName:'',contactEmail:'',contactPhone:'',branchesCount:1,estimatedMembers:0,requestedPlanCode:'',startTrial:true,contactAuthorized:false});
  const [plans, setPlans] = useState([]);
  const [planError, setPlanError] = useState('');
  const [planAttempt, setPlanAttempt] = useState(0);
  const [lookup, setLookup] = useState(null);
  const [looking, setLooking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(null);
  const intent = useRef(null);
  const alive = useRef(true);
  useEffect(()=>{alive.current=true;const controller=new AbortController();setPlanError('');
    listSaasPlansApi(token).then(rows=>{
      if(controller.signal.aborted)return;
      if(!Array.isArray(rows))throw new Error();
      setPlans(rows.filter(plan=>plan?.isActive===true && plan.code));
    })
      .catch(()=>{if(!controller.signal.aborted)setPlanError('No se pudieron cargar los planes.');});
    return()=>{controller.abort();pending.current?.abort();alive.current=false;};
  },[token,planAttempt]);
  function change(field, value) {
    if (intent.current) return;
    if(field==='ruc'){pending.current?.abort();setLookup(null);setLooking(false);}
    setForm(previous=>({...previous,[field]:value}));setError('');
  }
  async function consult() {
    if(looking || lookup?.ruc===form.ruc || intent.current)return;
    if(!isValidRuc(form.ruc)){setError('Introduce un RUC válido de 11 dígitos.');return;}
    pending.current?.abort();const controller=new AbortController();pending.current=controller;setLooking(true);setError('');
    try{const result=await lookupCompanyRucApi(form.ruc,controller.signal);if(!controller.signal.aborted&&alive.current){setLookup(result);setForm(previous=>({...previous,commercialName:previous.commercialName || (result.businessName.length<=150?result.businessName:'')}));}}
    catch(failure){if(!controller.signal.aborted&&alive.current)setError(failure.message);}
    finally{if(pending.current===controller&&alive.current){setLooking(false);pending.current=null;}}
  }
  async function submit(event) {
    event.preventDefault();if(busy || !canCreateCompany(user))return;
    if(!intent.current && (!lookup || lookup.ruc!==form.ruc || lookup.fiscalStatus!=='ACTIVO' || lookup.fiscalCondition!=='HABIDO')){setError('Consulta un RUC ACTIVO y HABIDO antes de continuar.');return;}
    setBusy(true);setError('');
    try{
      const payload=intent.current || companyCreationPayload({...form,requestId:crypto.randomUUID()});
      // Freeze the exact validated command only when sending it. Uncertain retries reuse it.
      const resultPromise=createOrganizationApi(token,payload);intent.current=payload;
      const result=await resultPromise;if(alive.current)onCreated(result);
    }catch(failure){if(alive.current)setError(failure.message);}
    finally{if(alive.current)setBusy(false);}
  }
  const locked=busy || Boolean(intent.current);
  return <Dialog open onClose={busy?undefined:onClose} fullWidth maxWidth="md" aria-labelledby="new-company-title">
    <DialogTitle id="new-company-title">Nueva empresa</DialogTitle>
    <Box component="form" onSubmit={submit}>
      <DialogContent><Stack sx={{gap:2,pt:1}}>
        <Typography variant="body2">Registra la empresa y su contacto administrador. Las sedes se configuran después, dentro de su empresa.</Typography>
        <Stack direction={{xs:'column',sm:'row'}} sx={{gap:2,alignItems:{sm:'flex-start'}}}>
          <TextField
            label="RUC"
            value={form.ruc}
            required
            disabled={locked}
            fullWidth
            onChange={e=>change('ruc',e.target.value)}
            onBlur={()=>{if(isValidRuc(form.ruc))consult();}}
            slotProps={{htmlInput:{maxLength:11,inputMode:'numeric',pattern:'[0-9]{11}'}}}
          />
          <Button variant="outlined" disabled={locked||looking} onClick={consult} sx={{flexShrink:0,minHeight:44}}>{looking?'Consultando…':'Consultar RUC'}</Button>
        </Stack>
        {lookup&&<Alert severity={lookup.fiscalStatus==='ACTIVO'&&lookup.fiscalCondition==='HABIDO'?'success':'warning'}><Typography sx={{overflowWrap:'anywhere'}}>{lookup.businessName}</Typography><Typography variant="body2">{lookup.address || 'Dirección no informada'}</Typography><Typography variant="caption">{lookup.fiscalStatus} · {lookup.fiscalCondition}</Typography></Alert>}
        <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'1fr 1fr'},gap:2}}>
          {[['commercialName','Nombre comercial'],['city','Ciudad'],['district','Distrito'],['contactName','Nombre del contacto'],['contactEmail','Correo del administrador'],['contactPhone','Teléfono de contacto']].map(([field,label])=><TextField key={field} label={label} type={field==='contactEmail'?'email':'text'} required fullWidth disabled={locked} value={form[field]} onChange={e=>change(field,e.target.value)} slotProps={{htmlInput:{maxLength:companyFieldLimits[field]}}}/>)}
          <TextField label="Sedes estimadas" type="number" required disabled={locked} value={form.branchesCount} onChange={e=>change('branchesCount',e.target.value)} slotProps={{htmlInput:companyCountLimits.branchesCount}}/>
          <TextField label="Socios estimados" type="number" required disabled={locked} value={form.estimatedMembers} onChange={e=>change('estimatedMembers',e.target.value)} slotProps={{htmlInput:companyCountLimits.estimatedMembers}}/>
          <TextField select label="Plan solicitado" required disabled={locked||!plans.length} value={form.requestedPlanCode} onChange={e=>change('requestedPlanCode',e.target.value)}>{plans.map(plan=><MenuItem key={plan.code} value={plan.code}>{plan.name||plan.code}</MenuItem>)}</TextField>
        </Box>
        {planError&&<Alert severity="error" action={<Button onClick={()=>setPlanAttempt(n=>n+1)}>Reintentar</Button>}>{planError}</Alert>}
        <FormControlLabel control={<Checkbox disabled={locked} checked={form.startTrial} onChange={e=>change('startTrial',e.target.checked)}/>} label="Iniciar período de prueba del plan"/>
        <FormControlLabel control={<Checkbox disabled={locked} checked={form.contactAuthorized} onChange={e=>change('contactAuthorized',e.target.checked)}/>} label="Autorizo a este contacto a administrar esta empresa"/>
        <Alert severity="info">El contacto recibirá un enlace de activación para aceptar las condiciones y crear su contraseña. Esto no publica el gimnasio ni activa cobros reales.</Alert>
        {error&&<Alert severity="error">{error}</Alert>}
        {intent.current&&error&&<Typography variant="body2">Se conservaron los datos de esta operación. Reintentar usa la misma referencia y evita duplicar la empresa. Puedes cerrar y consultar el listado.</Typography>}
      </Stack></DialogContent>
      <DialogActions sx={{p:3,gap:1,flexWrap:'wrap'}}><Button onClick={onClose} disabled={busy}>Cancelar</Button><Button type="submit" variant="contained" disabled={busy||looking||!form.contactAuthorized||!plans.length}>{busy?'Creando…':intent.current?'Reintentar operación':'Crear empresa'}</Button></DialogActions>
    </Box>
  </Dialog>;
}
