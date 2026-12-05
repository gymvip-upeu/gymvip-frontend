import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React,{useEffect,useState} from 'react';
import { Alert, Box, Button, LinearProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { isSuperAdminAccount } from '../../../domain/policy/permissionsService.js';


export default function PlatformContextSelector({scope={},onCompanyChange,onBranchChange}) {
  const { listPlatformCompanyOptions, listPlatformBranchOptions } = useApplicationServices().platformContext;

  const {token,user}=useAuth();
  const [companyState,setCompanies]=useState(null);
  const [companyError,setCompanyError]=useState('');
  const [branchState,setBranches]=useState(null);
  const [branchError,setBranchError]=useState('');
  const [attempt,retry]=useState(0);
  const platform=isSuperAdminAccount(user);
  const companies=companyState?.token===token?companyState.rows:null;
  const branches=branchState?.token===token&&branchState.organizationId===scope.organizationId?branchState.rows:null;
  useEffect(()=>{
    if(!platform)return;
    const controller=new AbortController();setCompanies(null);setCompanyError('');
    listPlatformCompanyOptions(token,controller.signal).then(rows=>{if(!controller.signal.aborted)setCompanies({token,rows});})
      .catch(()=>{if(!controller.signal.aborted)setCompanyError('No se pudieron cargar las empresas autorizadas.');});
    return ()=>controller.abort();
  },[token,user?.id,platform,attempt]);
  useEffect(()=>{
    const controller=new AbortController();setBranches(null);setBranchError('');
    if(platform&&scope.organizationId)listPlatformBranchOptions(token,scope.organizationId,controller.signal)
      .then(rows=>{if(!controller.signal.aborted)setBranches({token,organizationId:scope.organizationId,rows});})
      .catch(()=>{if(!controller.signal.aborted)setBranchError('No se pudieron cargar las sedes de esta empresa.');});
    return ()=>controller.abort();
  },[token,platform,scope.organizationId,attempt]);
  if(!platform)return null;
  const companyId=companies?.some(item=>item.organizationId===scope.organizationId)?scope.organizationId:'';
  const branchId=branches?.some(item=>item.id===scope.branchId)?scope.branchId:'';
  return <Paper component="section" variant="outlined" aria-label="Contexto empresarial" sx={{p:{xs:2,sm:2.5},minWidth:0,mb:3}}>
    <Typography component="h2" variant="h6" sx={{mb:1}}>Empresa y sede de trabajo</Typography>
    <Typography variant="body2" color="text.secondary" sx={{mb:2}}>Selecciona aquí el ámbito de consulta. Cada operación requiere el contexto y los permisos correspondientes.</Typography>
    {!companies&&!companyError&&<LinearProgress aria-label="Cargando empresas autorizadas" sx={{mb:2}}/>}
    {companyError&&<Alert severity="error" sx={{mb:2}} action={<Button color="inherit" onClick={()=>retry(n=>n+1)}>Reintentar</Button>}>{companyError}</Alert>}
    <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'1fr 1fr'},gap:2}}>
      <TextField select fullWidth label="Empresa de trabajo" value={companyId} disabled={!companies||Boolean(companyError)} onChange={event=>{
        onCompanyChange?.(companies.find(item=>item.organizationId===event.target.value)||null);
        onBranchChange?.(null);
      }}>
        <MenuItem value="">Selecciona una empresa</MenuItem>
        {companies?.map(item=><MenuItem key={item.organizationId} value={item.organizationId}>{item.organizationName}</MenuItem>)}
      </TextField>
      <TextField select fullWidth label="Sede de trabajo" value={branchId} disabled={!scope.organizationId||!branches||Boolean(branchError)} onChange={event=>onBranchChange?.(branches.find(item=>item.id===event.target.value)||null)}>
        <MenuItem value="">Todas las sedes de la empresa</MenuItem>
        {branches?.map(item=><MenuItem key={item.id} value={item.id}>{item.name}</MenuItem>)}
      </TextField>
    </Box>
    {branchError&&<Alert severity="error" sx={{mt:2}} action={<Button color="inherit" onClick={()=>retry(n=>n+1)}>Reintentar</Button>}>{branchError}</Alert>}
    {companies?.length===0&&<Alert severity="info" sx={{mt:2}}>No hay empresas con licencia disponibles en este catálogo.</Alert>}
    {scope.organizationId&&branches?.length===0&&<Alert severity="info" sx={{mt:2}}>La empresa no tiene sedes disponibles. Puedes consultar su estructura o registrar una sede si tienes permiso.</Alert>}
    {scope.organizationId&&branches===null&&!branchError&&<Stack sx={{mt:2}}><LinearProgress aria-label="Cargando sedes de la empresa"/></Stack>}
  </Paper>;
}
