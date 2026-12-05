import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, LinearProgress, Paper, Stack, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { canCreateCompany } from '../../../domain/model/companyOnboarding.js';
import { limitCompanySearch, matchesCompanySearch } from '../../../domain/model/companySearch.js';
import NewCompanyDialog from './NewCompanyDialog.jsx';

export default function PlatformCompaniesPanel({ onOpenCompany }) {
  const { token, user } = useAuth();
  const { listLicensesApi } = useApplicationServices().saasPlatform;
  const [state, setState] = useState({rows:[],loading:true,error:''});
  const [attempt, retry] = useState(0);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const allowed=canCreateCompany(user);
  useEffect(()=>{
    if(!allowed)return;
    const controller=new AbortController();setState(previous=>({...previous,loading:true,error:''}));
    listLicensesApi(token,controller.signal).then(rows=>{
      if(!Array.isArray(rows))throw new Error();
      if(!controller.signal.aborted)setState({rows,loading:false,error:''});
    }).catch(()=>{if(!controller.signal.aborted)setState(previous=>({...previous,loading:false,error:'No se pudieron consultar las empresas.'}));});
    return()=>controller.abort();
  },[token,allowed,attempt]);
  if(!allowed)return null;
  const filtered=state.rows.filter(row=>matchesCompanySearch([row.organizationName,row.legalName,row.taxId], search));
  return <Paper component="section" variant="outlined" sx={{p:{xs:2,sm:3},mb:3,minWidth:0}} aria-label="Empresas de la plataforma">
    <Stack direction={{xs:'column',sm:'row'}} sx={{gap:2,justifyContent:'space-between',alignItems:{sm:'center'},mb:2}}>
      <Box><Typography component="h2" variant="h6">Empresas de la plataforma</Typography><Typography variant="body2" color="text.secondary">Crea empresas aquí. Abre cada empresa para gestionar sus sedes.</Typography></Box>
      <Stack direction="row" sx={{gap:1.5,flexWrap:'wrap'}}><Button onClick={()=>retry(n=>n+1)} disabled={state.loading}>Actualizar</Button><Button variant="contained" onClick={()=>setCreating(true)}>Nueva empresa</Button></Stack>
    </Stack>
    {notice&&<Alert severity="info" sx={{mb:2}} onClose={()=>setNotice('')}>{notice}</Alert>}
    <TextField fullWidth label="Buscar empresa o RUC" value={search} onChange={e=>setSearch(limitCompanySearch(e.target.value))} helperText="Nombre de la empresa o RUC de hasta 11 dígitos." sx={{mb:2}}/>
    {state.loading&&<LinearProgress aria-label="Consultando empresas"/>}
    {state.error&&<Alert severity="error" action={<Button onClick={()=>retry(n=>n+1)}>Reintentar</Button>}>{state.error}</Alert>}
    <Stack sx={{gap:1.5,mt:2}}>{filtered.map(row=><Paper variant="outlined" key={row.organizationId} sx={{p:2}}>
      <Stack direction={{xs:'column',sm:'row'}} sx={{gap:2,alignItems:{sm:'center'},justifyContent:'space-between'}}>
        <Box sx={{minWidth:0}}><Typography sx={{fontWeight:650,overflowWrap:'anywhere'}}>{row.organizationName}</Typography><Typography variant="body2" sx={{overflowWrap:'anywhere'}}>{row.legalName || 'Razón social sin confirmar'} · RUC {row.taxId || 'Sin registrar'}</Typography><Chip size="small" sx={{mt:1}} label={row.organizationStatus==='PENDIENTE_ACTIVACION'?'Pendiente de activación':row.organizationStatus || 'Estado no informado'}/></Box>
        {onOpenCompany&&<Button variant="outlined" sx={{flexShrink:0,minHeight:44}} onClick={()=>onOpenCompany(row)} aria-label={'Abrir empresa '+row.organizationName}>Abrir empresa</Button>}
      </Stack>
    </Paper>)}</Stack>
    {!state.loading&&!state.error&&!filtered.length&&<Typography sx={{mt:2}}>{search?'No hay empresas con esa búsqueda.':'Todavía no hay empresas registradas.'}</Typography>}
    {creating&&<NewCompanyDialog key={token} onClose={()=>setCreating(false)} onCreated={result=>{
      setCreating(false);setNotice('Empresa creada, pendiente de activación del contacto. '+(result.emailStatus==='FAILED'?'No se pudo enviar la invitación. Revisa el canal antes de reenviarla.':'Consulta el estado de la invitación en Afiliaciones B2B.'));retry(n=>n+1);
    }}/>}
  </Paper>;
}
