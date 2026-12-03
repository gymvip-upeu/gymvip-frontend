import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import { Alert, Box, Button, Chip, LinearProgress, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';

import CompanyRequestReviewDialog from './CompanyRequestReviewDialog.jsx';
import CompanyApprovalDialog from './CompanyApprovalDialog.jsx';
import { canCreateCompany, canRequestCompanyApproval } from '../../../domain/model/companyOnboarding.js';
import { companyRequestReceivedDay } from '../../../domain/policy/companyRequestReview.js';

const statuses={RECIBIDA:'Recibida',EN_REVISION:'En revisión',OBSERVADA:'Observada',APROBADA:'Aprobada',INVITACION_ENVIADA:'Invitación enviada',ACTIVADA:'Activada',RECHAZADA:'Rechazada',ARCHIVADA:'Archivada'};
const color=status=>['APROBADA','ACTIVADA'].includes(status)?'success':status==='RECHAZADA'?'error':status==='OBSERVADA'?'warning':'default';
const displayDate=value=>value?new Date(value).toLocaleDateString('es-PE',{timeZone:'America/Lima'}):'Sin fecha';
function invitationFeedback(status) {
  if(status==='PENDING')return 'Invitación en cola. Consulta su estado antes de considerar completado el envío.';
  if(status==='UNCONFIGURED')return 'Canal de invitación pendiente de configuración.';
  if(status==='SIMULATED')return 'Invitación simulada; no se envió un correo.';
  if(status==='FAILED')return 'No se pudo enviar la invitación.';
  if(status==='ACCEPTED')return 'Invitación aceptada por el proveedor.';
  return '';
}
export default function CompanyRequestsPage({onOpenCompany}) {
  const { listCompanyRequestsApi } = useApplicationServices().saasPlatform;

  const {token,user}=useAuth();
  const [requests,setRequests]=useState([]);
  const [statusFilter,setStatus]=useState('');
  const [search,setSearch]=useState('');
  const [plan,setPlan]=useState('');
  const [since,setSince]=useState('');
  const [page,setPage]=useState(0);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [selected,setSelected]=useState(null);
  const [approval,setApproval]=useState(null);
  const [created,setCreated]=useState(null);
  const pending=useRef(null);
  const load=useCallback(async()=>{
    pending.current?.abort();const controller=new AbortController();pending.current=controller;
    setLoading(true);setError('');
    try {
      const rows=await listCompanyRequestsApi(token,statusFilter,controller.signal);
      if(controller.signal.aborted)return null;
      if(!Array.isArray(rows))throw new Error('No se pudo consultar el listado de solicitudes.');
      setRequests(rows);return rows;
    }catch(reason){if(!controller.signal.aborted)setError(reason.message||'No se pudieron consultar las solicitudes.');return null;}
    finally{if(pending.current===controller){pending.current=null;setLoading(false);}}
  },[token,statusFilter]);
  useEffect(()=>{load();return()=>pending.current?.abort();},[load]);
  const filtered=requests.filter(request=>(!statusFilter||request.status===statusFilter)&&(!plan||request.requestedPlanCode===plan)
    &&(!since||companyRequestReceivedDay(request.createdAtUtc)>=since)
    &&(!search.trim()||[request.businessName,request.commercialName,request.ruc,request.contactName,request.contactEmail,request.trackingCode].join(' ').toLocaleLowerCase('es-PE').includes(search.trim().toLocaleLowerCase('es-PE'))));
  const safePage=Math.min(page,Math.max(0,Math.ceil(filtered.length/10)-1));
  const visible=filtered.slice(safePage*10,safePage*10+10);
  async function updated(message) {
    if(message)setNotice(message);
    const rows=await load();const fresh=rows?.find(row=>row.id===selected?.id);
    if(fresh)setSelected(fresh);return fresh;
  }
  function actions(request) {
    return <Stack direction="row" sx={{gap:1.5,flexWrap:'wrap',mt:{xs:2,md:0}}}>
      {canCreateCompany(user)&&canRequestCompanyApproval(request)&&<Button variant="contained" disabled={loading} sx={{minHeight:44}} onClick={()=>setApproval(request)}>Aprobar y crear</Button>}
      {request.approvedOrganizationId&&onOpenCompany&&<Button variant="outlined" sx={{minHeight:44}} onClick={()=>onOpenCompany({organizationId:request.approvedOrganizationId,organizationName:request.commercialName||request.businessName})}>Abrir empresa</Button>}
      <Button variant="outlined" disabled={loading} sx={{minHeight:44}} aria-label={'Revisar solicitud de '+(request.commercialName||request.businessName)} onClick={()=>setSelected(request)}>Revisar</Button>
    </Stack>;
  }
  return <Box sx={{maxWidth:1440,mx:'auto',minWidth:0}}>
    <Stack direction={{xs:'column',sm:'row'}} sx={{gap:2,alignItems:{sm:'center'},justifyContent:'space-between',mb:3}}>
      <Box sx={{minWidth:0}}><Typography component="h1" variant="h4" sx={{mb:1}}>Solicitudes de Afiliación B2B</Typography><Typography variant="body2" color="text.secondary">Solicitudes de la web y la app. Aprueba con la comprobación fiscal del servidor y tu autorización del contacto. La revisión detallada conserva el historial y las demás decisiones.</Typography></Box>
      <Button variant="outlined" onClick={load} disabled={loading} sx={{flexShrink:0}}>Actualizar solicitudes</Button>
    </Stack>
    <Paper variant="outlined" sx={{p:{xs:2,sm:2.5},mb:3}}>
      <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'1fr 1fr',lg:'2fr 1fr 1fr 1fr'},gap:2}}>
        <TextField fullWidth label="Buscar empresa, RUC o contacto" value={search} onChange={event=>{setSearch(event.target.value);setPage(0);}}/>
        <TextField select fullWidth label="Estado de solicitud" value={statusFilter} onChange={event=>{setStatus(event.target.value);setPage(0);}}><MenuItem value="">Todos los estados</MenuItem>{Object.entries(statuses).map(([value,label])=><MenuItem value={value} key={value}>{label}</MenuItem>)}</TextField>
        <TextField select fullWidth label="Plan solicitado" value={plan} onChange={event=>{setPlan(event.target.value);setPage(0);}}><MenuItem value="">Todos los planes</MenuItem>{[...new Set(requests.map(item=>item.requestedPlanCode))].filter(Boolean).map(value=><MenuItem key={value} value={value}>{value}</MenuItem>)}</TextField>
        <TextField fullWidth type="date" label="Recibida desde (Lima)" value={since} slotProps={{inputLabel:{shrink:true}}} onChange={event=>{setSince(event.target.value);setPage(0);}}/>
      </Box>
    </Paper>
    {loading&&<LinearProgress aria-label="Consultando solicitudes" sx={{mb:2}}/>}
    {error&&<Alert severity="error" sx={{mb:2}} action={<Button color="inherit" onClick={load}>Reintentar</Button>}>{error}</Alert>}
    {notice&&<Alert severity="info" onClose={()=>setNotice('')} sx={{mb:2}}>{notice}</Alert>}
    {created&&onOpenCompany&&<Alert severity="success" sx={{mb:2}} action={<Button color="inherit" onClick={()=>onOpenCompany(created)}>Abrir empresa</Button>}>Empresa creada. El acceso del contacto queda pendiente hasta su activación.</Alert>}
    <Typography variant="body2" color="text.secondary" sx={{mb:2}}>{loading?'Actualizando la consulta…':filtered.length+' solicitudes en este filtro'}</Typography>
    {!loading&&!error&&!visible.length&&<Alert severity="info">No hay solicitudes que coincidan con estos filtros. Puedes cambiar la búsqueda o el estado.</Alert>}
    <Stack sx={{display:{xs:'flex',md:'none'},gap:2}}>
      {visible.map(request=><Paper key={request.id} variant="outlined" sx={{p:2,minWidth:0}}>
        <Stack direction="row" sx={{gap:1,alignItems:'flex-start',justifyContent:'space-between',mb:1.5}}><Typography component="h2" variant="h6" sx={{overflowWrap:'anywhere'}}>{request.commercialName||request.businessName}</Typography><Chip size="small" label={statuses[request.status]||request.status} color={color(request.status)}/></Stack>
        <Typography variant="body2" sx={{overflowWrap:'anywhere'}}>RUC {request.ruc} · {displayDate(request.createdAtUtc)} · {request.requestedPlanCode||'Plan sin especificar'}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{mt:1,overflowWrap:'anywhere'}}>{request.contactName} · {request.contactEmail}</Typography>
        {request.invitationStatus&&<Typography variant="caption" color="text.secondary">{invitationFeedback(request.invitationStatus)}</Typography>}
        {actions(request)}
      </Paper>)}
    </Stack>
    <TableContainer component={Paper} variant="outlined" sx={{display:{xs:'none',md:'block'},overflowX:'auto'}} tabIndex={0} role="region" aria-label="Solicitudes de afiliación empresarial">
      <Table sx={{minWidth:900}}><TableHead><TableRow>{['Empresa','RUC','Fecha','Contacto','Plan','Estado','Acción'].map(label=><TableCell key={label} sx={label==='Acción'?{position:'sticky',right:0,bgcolor:'background.paper',zIndex:2}:undefined}>{label}</TableCell>)}</TableRow></TableHead>
        <TableBody>{visible.map(request=><TableRow key={request.id}>
          <TableCell sx={{maxWidth:260,overflowWrap:'anywhere'}}><Typography variant="body2" sx={{fontWeight:650}}>{request.commercialName||request.businessName}</Typography><Typography variant="caption" color="text.secondary">{request.trackingCode}</Typography></TableCell>
          <TableCell sx={{whiteSpace:'nowrap'}}>{request.ruc}</TableCell><TableCell>{displayDate(request.createdAtUtc)}</TableCell>
          <TableCell sx={{maxWidth:240,overflowWrap:'anywhere'}}><Typography variant="body2">{request.contactName}</Typography><Typography variant="caption" color="text.secondary">{request.contactEmail}</Typography></TableCell>
          <TableCell>{request.requestedPlanCode||'Sin especificar'}</TableCell><TableCell><Chip size="small" label={statuses[request.status]||request.status} color={color(request.status)}/>{request.invitationStatus&&<Typography variant="caption" display="block" color="text.secondary">{invitationFeedback(request.invitationStatus)}</Typography>}</TableCell>
          <TableCell sx={{position:'sticky',right:0,bgcolor:'background.paper',zIndex:1,minWidth:210}}>{actions(request)}</TableCell>
        </TableRow>)}</TableBody>
      </Table>
    </TableContainer>
    <TablePagination component="div" count={filtered.length} page={safePage} rowsPerPage={10} rowsPerPageOptions={[]} onPageChange={(_,value)=>setPage(value)} getItemAriaLabel={type=>type==='next'?'Página siguiente':'Página anterior'} labelDisplayedRows={({from,to,count})=>from+'–'+to+' de '+count} sx={{mt:1,'& .MuiTablePagination-toolbar':{px:0},'& .MuiTablePagination-actions':{ml:1}}}/>
    {selected&&<CompanyRequestReviewDialog key={selected.id} request={selected} token={token} onClose={()=>setSelected(null)} onUpdated={updated}/>}
    {approval&&<CompanyApprovalDialog key={approval.id+token} request={approval} onClose={()=>setApproval(null)} onApproved={result=>{
      setApproval(null);setCreated(result);setNotice(invitationFeedback(result.emailStatus));load();
    }}/>}
  </Box>;
}
