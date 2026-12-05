import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React,{useEffect,useRef,useState} from 'react';
import { Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel, LinearProgress, Menu, MenuItem, Stack, TextField, Typography, useMediaQuery, useTheme } from '@mui/material';


import { canApproveCompanyRequest,initialCompanyVerification,matchingAutomaticCheck,verificationPayload } from '../../../domain/policy/companyRequestReview.js';

const fieldGrid={display:'grid',gridTemplateColumns:{xs:'1fr',md:'1fr 1fr'},gap:2};
const dateLabel=value=>value?new Date(value).toLocaleString('es-PE',{timeZone:'America/Lima'}):'Sin fecha registrada';
const providerMessages={
  PROVIDER_NOT_CONFIGURED:'La consulta automática no está configurada. Puedes registrar una revisión manual de SUNAT con evidencia.',
  PROVIDER_AUTH_ERROR:'El proveedor rechazó la autorización. Conserva la solicitud y utiliza la revisión manual autorizada.',
  PROVIDER_QUOTA_EXCEEDED:'Se alcanzó la cuota del proveedor. Evita repetir la consulta y registra evidencia manual si corresponde.',
  PROVIDER_UNAVAILABLE:'El proveedor no está disponible. Puedes reintentar después o registrar evidencia manual.',
  PROVIDER_INVALID_RESPONSE:'La respuesta del proveedor no pudo verificarse. No se modificó el resultado fiscal.',
  DOCUMENT_NOT_FOUND:'El proveedor no encontró el RUC. Revisa el número declarado y contrástalo con SUNAT.',
  INVALID_RUC:'El RUC declarado no tiene una estructura válida. Revisa los datos mediante el procedimiento de afiliación.',
};
function Section({title,children}) {
  return <Box component="section" sx={{minWidth:0}}><Typography component="h3" variant="h6" sx={{mb:2}}>{title}</Typography><Stack sx={{gap:2}}>{children}</Stack></Box>;
}
function Datum({label,value}) {
  return <Box sx={{minWidth:0}}><Typography variant="caption" color="text.secondary">{label}</Typography><Typography variant="body2" sx={{overflowWrap:'anywhere'}}>{value||'Sin información registrada'}</Typography></Box>;
}
export default function CompanyRequestReviewDialog({request,token,onClose,onUpdated}) {
  const { listCompanyFiscalChecksApi, verifyCompanyRucApi, recordCompanyVerificationApi, approveCompanyRequestApi, resendCompanyInvitationApi, reviewCompanyRequestApi } = useApplicationServices().saasPlatform;
  const { config } = useApplicationServices();

  const theme=useTheme();const mobile=useMediaQuery(theme.breakpoints.down('sm'));
  const [values,setValues]=useState(()=>initialCompanyVerification(request));
  const [checks,setChecks]=useState([]);
  const [historyLoading,setHistoryLoading]=useState(true);
  const [historyError,setHistoryError]=useState('');
  const [showAllChecks,setShowAllChecks]=useState(false);
  const [manualMode,setManualMode]=useState(false);
  const [manual,setManual]=useState({source:'',checkedAt:'',reference:''});
  const [notes,setNotes]=useState(request.reviewNotes||'');
  const [error,setError]=useState('');
  const [feedback,setFeedback]=useState('');
  const [providerError,setProviderError]=useState('');
  const [busy,setBusy]=useState('');
  const [menu,setMenu]=useState(null);
  const [decision,setDecision]=useState('');
  const active=useRef(null);const alive=useRef(true);
  useEffect(()=>{
    const controller=new AbortController();alive.current=true;
    listCompanyFiscalChecksApi(token,request.id,controller.signal).then(rows=>{if(!controller.signal.aborted)setChecks(Array.isArray(rows)?rows:[]);})
      .catch(()=>{if(!controller.signal.aborted)setHistoryError('No se pudo cargar el historial fiscal. La solicitud y sus datos siguen disponibles.');})
      .finally(()=>{if(!controller.signal.aborted)setHistoryLoading(false);});
    return()=>{alive.current=false;controller.abort();active.current?.abort();};
  },[token,request.id]);
  const automatic=matchingAutomaticCheck(checks,request.ruc,values);
  const dirty=JSON.stringify(values)!==JSON.stringify(initialCompanyVerification(request));
  const change=(key,value)=>setValues(current=>({...current,[key]:value}));
  async function run(label,work) {
    if(active.current)return;
    const controller=new AbortController();active.current=controller;setBusy(label);setError('');setFeedback('');
    try{await work(controller.signal);}catch(reason){if(alive.current&&!controller.signal.aborted)setError(reason.message||'No se pudo completar la acción.');}
    finally{if(active.current===controller){active.current=null;if(alive.current)setBusy('');}}
  }
  function queryRuc() {
    run('Consultando RUC',async signal=>{
      setProviderError('');
      try{
        const result=await verifyCompanyRucApi(token,request.id,signal);
        if(signal.aborted||!alive.current)return;
        if(!result.success||result.code!=='FOUND') {
          setProviderError(providerMessages[result.code]||'La consulta no obtuvo un resultado fiscal verificable. Puedes conservar la solicitud y registrar evidencia manual.');return;
        }
        const check={...result,ruc:request.ruc,source:result.source||'APIPERUDEV'};
        setChecks(current=>[check,...current]);
        setValues(current=>({...current,fiscalStatus:result.fiscalStatus==='ACTIVO'?'ACTIVO':'OBSERVADO',fiscalCondition:result.fiscalCondition==='HABIDO'?'HABIDO':'OBSERVADO',verifiedBusinessName:result.businessName||''}));
        setFeedback(result.cached?'Se recuperó una consulta fiscal registrada. Revisa su antigüedad y los demás requisitos.':'Consulta fiscal recibida. La representación y el contacto requieren revisión independiente.');
        await onUpdated();
      }catch(reason){if(!signal.aborted&&alive.current)setProviderError(providerMessages[reason.code]||'No se pudo completar la consulta automática. El RUC sigue sin un nuevo resultado verificado; puedes usar la revisión manual de SUNAT.');}
    });
  }
  function save(event) {
    event.preventDefault();
    run('Guardando revisión',async signal=>{
      const payload=verificationPayload(values,{ruc:request.ruc,checks,manual:manualMode?manual:null});
      await recordCompanyVerificationApi(token,request.id,payload);
      if(signal.aborted||!alive.current)return;
      const updated=await onUpdated('Revisión guardada. La aprobación sigue siendo una acción independiente.');
      if(signal.aborted||!alive.current)return;
      if(updated)setValues(initialCompanyVerification(updated));
      setFeedback('Revisión guardada. Comprueba los requisitos pendientes antes de aprobar.');
    });
  }
  function act(action) {
    if((action==='OBSERVADA'||action==='RECHAZADA')&&!notes.trim()){setError('Escribe una observación que justifique esta decisión.');return;}
    run('Procesando decisión',async signal=>{
      let message;
      if(action==='approve') {
        await approveCompanyRequestApi(token,request.id,true);message='La empresa fue aprobada. Revisa el estado de la invitación; la entrega de correo se verifica por separado.';
      } else if(action==='invite') {
        const result=await resendCompanyInvitationApi(token,request.id);message=result.emailStatus==='ACCEPTED'?'El proveedor aceptó la invitación.':'Invitación procesada. Consulta su estado de envío antes de considerar completada la entrega.';
      } else {await reviewCompanyRequestApi(token,request.id,{status:action,notes:notes.trim()});message='Decisión administrativa registrada.';}
      if(signal.aborted||!alive.current)return;
      await onUpdated(message);if(alive.current){setFeedback(message);setDecision('');}
    });
  }
  const persistedFiscal=Boolean(request.fiscalReviewedAt);
  const fiscalLabel=providerError?'Error de consulta':automatic||persistedFiscal?(values.fiscalStatus==='ACTIVO'&&values.fiscalCondition==='HABIDO'?'Resultado registrado':'Observado'):'Sin verificar';
  const fiscalColor=providerError?'warning':fiscalLabel==='Resultado registrado'?'success':fiscalLabel==='Observado'?'warning':'default';
  return <Dialog open fullWidth maxWidth="lg" fullScreen={mobile} onClose={()=>!busy&&onClose()} aria-labelledby="company-review-title">
    <Box component="form" onSubmit={save} sx={{display:'flex',flexDirection:'column',minHeight:0,maxHeight:mobile?'100dvh':'90dvh'}}>
      <DialogTitle id="company-review-title" sx={{pr:3,pb:2,overflowWrap:'anywhere'}}>Revisar solicitud de afiliación{' '}<Typography component="span" sx={{display:'block',mt:0.75}} variant="body2" color="text.secondary">{request.commercialName||request.businessName} · {request.trackingCode}</Typography></DialogTitle>
      <DialogContent dividers sx={{px:{xs:2,sm:3},py:3}}>
        <Stack sx={{gap:3.5}} divider={<Divider/>}>
          {error&&<Alert severity="error">{error}</Alert>}
          {feedback&&<Alert severity="info">{feedback}</Alert>}
          <Section title="Datos declarados por la empresa"><Box sx={fieldGrid}>
            <Datum label="Razón social declarada" value={request.businessName}/><Datum label="Nombre comercial" value={request.commercialName}/>
            <Datum label="RUC" value={request.ruc}/><Datum label="Ubicación" value={[request.district,request.city].filter(Boolean).join(', ')}/>
            <Datum label="Sedes propuestas" value={request.branchesCount?.toString()}/><Datum label="Plan solicitado" value={request.requestedPlanCode}/>
            <Datum label="Recepción (Lima)" value={dateLabel(request.createdAtUtc)}/><Datum label="Última actualización (Lima)" value={dateLabel(request.updatedAtUtc)}/><Datum label="Estado administrativo" value={request.status}/><Datum label="Teléfono de contacto declarado" value={request.contactPhone}/>
          </Box></Section>
          <Section title="Consulta fiscal">
            <Chip label={fiscalLabel} color={fiscalColor} variant="outlined" sx={{alignSelf:'flex-start'}}/>
            {providerError&&<Alert severity="warning">{providerError}</Alert>}
            <Stack direction={{xs:'column',sm:'row'}} sx={{gap:1.5,alignItems:{sm:'center'},flexWrap:'wrap'}}>
              <Button variant="outlined" disabled={Boolean(busy)} onClick={queryRuc}>{busy==='Consultando RUC'?'Consultando RUC…':'Consultar RUC'}</Button>
              <Button component="a" href={config.sunatRucHelpUrl} target="_blank" rel="noopener noreferrer">Consultar fuente oficial SUNAT</Button>
            </Stack>
            <Typography variant="body2" color="text.secondary">La consulta automática utiliza la cuota del proveedor. Ningún resultado confirma por sí solo representación, correo o aceptación legal.</Typography>
            {automatic&&<Alert severity="info">Fuente: ApiPeruDev · Consulta: {dateLabel(automatic.checkedAt)} (Lima).{automatic.cached?' Resultado recuperado de caché.':''}</Alert>}
            <Box sx={fieldGrid}>
              <TextField required select fullWidth label="Estado fiscal del RUC" value={values.fiscalStatus} disabled={Boolean(busy)} onChange={event=>change('fiscalStatus',event.target.value)}><MenuItem value="" disabled>Sin verificar</MenuItem><MenuItem value="ACTIVO">Activo</MenuItem><MenuItem value="OBSERVADO">Observado</MenuItem></TextField>
              <TextField required select fullWidth label="Condición del domicilio" value={values.fiscalCondition} disabled={Boolean(busy)} onChange={event=>change('fiscalCondition',event.target.value)}><MenuItem value="" disabled>Sin verificar</MenuItem><MenuItem value="HABIDO">Habido</MenuItem><MenuItem value="OBSERVADO">Observado</MenuItem></TextField>
            </Box>
            <TextField required fullWidth label="Razón social verificada en SUNAT" value={values.verifiedBusinessName} disabled={Boolean(busy)} slotProps={{htmlInput:{maxLength:200}}} onChange={event=>change('verifiedBusinessName',event.target.value)}/>
          </Section>
          <Section title="Representación empresarial"><TextField required fullWidth multiline minRows={2} label="Referencia de evidencia de representación" value={values.representativeEvidence} disabled={Boolean(busy)} slotProps={{htmlInput:{maxLength:240}}} onChange={event=>change('representativeEvidence',event.target.value)}/><Typography variant="body2" color="text.secondary">Registra una referencia a la evidencia revisada mediante el procedimiento autorizado. El RUC no acredita representación.</Typography></Section>
          <Section title="Verificación de contacto"><Box sx={fieldGrid}><Datum label="Responsable" value={request.contactName}/><Datum label="Correo declarado" value={request.contactEmail}/></Box><FormControlLabel sx={{alignItems:'flex-start',m:0}} label="Comprobé el control del correo registrado mediante el procedimiento autorizado" control={<Checkbox disabled={Boolean(busy)} checked={values.contactConfirmed} onChange={event=>change('contactConfirmed',event.target.checked)}/>}/></Section>
          <Section title="Evidencias e historial fiscal">
            <FormControlLabel sx={{m:0,alignItems:'flex-start'}} label="Registrar una consulta manual de SUNAT" control={<Checkbox disabled={Boolean(busy)} checked={manualMode} onChange={event=>setManualMode(event.target.checked)}/>}/>
            {!automatic&&!manualMode&&<Alert severity="info">Para guardar la revisión necesitas una consulta automática coincidente de las últimas 24 horas o registrar fuente, fecha y evidencia de consulta manual.</Alert>}
            {manualMode&&<Stack sx={{gap:2}}>
              <TextField required select fullWidth label="Fuente de consulta manual" value={manual.source} onChange={event=>setManual(current=>({...current,source:event.target.value}))}><MenuItem value="" disabled>Selecciona la fuente</MenuItem><MenuItem value="SUNAT_MANUAL">SUNAT · consulta manual oficial</MenuItem></TextField>
              <TextField required fullWidth label="Fecha y hora real de consulta (hora local)" type="datetime-local" value={manual.checkedAt} helperText="Introduce la hora local de una consulta real de las últimas 24 horas." slotProps={{inputLabel:{shrink:true}}} onChange={event=>setManual(current=>({...current,checkedAt:event.target.value}))}/>
              <TextField required fullWidth label="Referencia de evidencia fiscal" value={manual.reference} helperText="Entre 8 y 240 caracteres. No incluyas credenciales ni enlaces con parámetros privados." slotProps={{htmlInput:{minLength:8,maxLength:240}}} onChange={event=>setManual(current=>({...current,reference:event.target.value}))}/>
            </Stack>}
            {historyLoading&&<LinearProgress aria-label="Consultando historial fiscal"/>}
            {historyError&&<Alert severity="warning">{historyError}</Alert>}
            {!historyLoading&&!historyError&&!checks.length&&<Typography variant="body2" color="text.secondary">Sin consultas fiscales registradas.</Typography>}
            {(showAllChecks?checks:checks.slice(0,6)).map((check,index)=><Box key={check.id||index} sx={{overflowWrap:'anywhere'}}><Typography variant="body2">{check.source||'Fuente no informada'} · {check.code} · {dateLabel(check.checkedAt)} (Lima)</Typography>{check.checkedBy&&<Typography variant="caption" color="text.secondary">Registrada por {check.checkedBy}</Typography>}{check.fiscalEvidenceReference&&<Typography variant="caption" display="block" color="text.secondary">Referencia: {check.fiscalEvidenceReference}</Typography>}</Box>)}
            {checks.length>6&&<Button onClick={()=>setShowAllChecks(current=>!current)}>{showAllChecks?'Resumir historial':'Ver historial completo ('+checks.length+')'}</Button>}
          </Section>
          <Section title="Decisión administrativa">
            <Typography variant="body2" color="text.secondary">{request.legalAccepted===true?'Aceptación legal registrada por el solicitante.':request.legalAccepted===false?'No hay aceptación legal registrada.':'La aceptación legal se verifica en el procedimiento de aprobación.'} Guardar evidencia no aprueba ni activa automáticamente la empresa.</Typography>
            <TextField fullWidth multiline minRows={3} label="Observaciones de la revisión" value={notes} disabled={Boolean(busy)} onChange={event=>setNotes(event.target.value)}/>
            {decision&&<Alert severity="warning" action={<Button color="inherit" onClick={()=>setDecision('')}>Cancelar decisión</Button>}>Se registrará la solicitud como {decision==='OBSERVADA'?'observada':'rechazada'}. Revisa la justificación antes de confirmar.</Alert>}
            {decision&&<Button color={decision==='RECHAZADA'?'error':'primary'} variant="outlined" disabled={Boolean(busy)||!notes.trim()} onClick={()=>act(decision)}>Confirmar {decision==='OBSERVADA'?'observación':'rechazo'}</Button>}
            {dirty&&<Alert severity="info">Hay cambios de revisión sin guardar. Guarda primero la evidencia para habilitar una decisión basada en datos registrados.</Alert>}
          </Section>
        </Stack>
      </DialogContent>
      <DialogActions sx={{px:{xs:2,sm:3},py:2,gap:1,flexWrap:'wrap','& .MuiButton-root':{minHeight:44}}}>
        <Button disabled={Boolean(busy)} onClick={onClose}>Cerrar</Button>
        {!request.approvedOrganizationId&&<><Button disabled={Boolean(busy)} onClick={event=>setMenu(event.currentTarget)}>Más acciones</Button><Button type="submit" variant="outlined" disabled={Boolean(busy)}>{busy==='Guardando revisión'?'Guardando…':'Guardar revisión'}</Button><Button variant="contained" disabled={Boolean(busy)||dirty||!canApproveCompanyRequest(request)} onClick={()=>act('approve')}>Aprobar y crear</Button></>}
        {request.approvedOrganizationId&&request.status!=='ACTIVADA'&&<Button variant="outlined" disabled={Boolean(busy)} onClick={()=>act('invite')}>Reenviar invitación</Button>}
      </DialogActions>
      <Menu anchorEl={menu} open={Boolean(menu)} onClose={()=>setMenu(null)}><MenuItem onClick={()=>{setDecision('OBSERVADA');setMenu(null);}}>Observar solicitud</MenuItem><MenuItem onClick={()=>{setDecision('RECHAZADA');setMenu(null);}}>Rechazar solicitud</MenuItem></Menu>
    </Box>
  </Dialog>;
}
