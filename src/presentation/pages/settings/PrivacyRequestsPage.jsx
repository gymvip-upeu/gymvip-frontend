import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, {useEffect,useState} from 'react';
import {Alert,Box,Button,Chip,IconButton,MenuItem,Paper,Stack,Table,TableBody,TableCell,TableContainer,TableHead,TableRow,TextField,Tooltip,Typography} from '@mui/material';
import {useAuth} from '../../contexts/AuthContext.jsx';
import {Icon} from '../../components/common/Icons.jsx';


const labels={RECEIVED:'Recibida',IDENTITY_PENDING:'Identidad pendiente',UNDER_REVIEW:'En revisión',ANSWERED:'Respondida',REJECTED:'Rechazada'};
const transitions={RECEIVED:['IDENTITY_PENDING','UNDER_REVIEW','REJECTED'],IDENTITY_PENDING:['UNDER_REVIEW','REJECTED'],UNDER_REVIEW:['ANSWERED','REJECTED']};
export default function PrivacyRequestsPage() {
  const { listPrivacyRequests, reviewPrivacyRequest } = useApplicationServices().privacy;

  const {token}=useAuth();
  const [filter,setFilter]=useState('RECEIVED'),[page,setPage]=useState(0),[rows,setRows]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[refresh,setRefresh]=useState(0);
  const [selected,setSelected]=useState(null),[next,setNext]=useState(''),[verification,setVerification]=useState(''),[response,setResponse]=useState(''),[saving,setSaving]=useState(false),[notice,setNotice]=useState('');
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError('');setSelected(null);setRows([]);
    listPrivacyRequests(token,{status:filter,page,signal:controller.signal}).then(data=>{if(!controller.signal.aborted)setRows(data);}).catch(err=>{if(!controller.signal.aborted)setError(err.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[token,filter,page,refresh]);
  function open(row){setSelected(row);setNext(transitions[row.status]?.[0]||'');setVerification(row.verificationReference||'');setResponse(row.responseReference||'');setError('');setNotice('');}
  async function save(e){e.preventDefault();setSaving(true);setError('');try{await reviewPrivacyRequest(token,selected.id,{version:selected.version,status:next,verificationReference:verification.trim(),responseReference:response.trim()});setSelected(null);setNotice('Revisión registrada con historial.');setRefresh(v=>v+1);}catch(err){setError(err.message);}finally{setSaving(false);}}
  return <Stack spacing={3} sx={{maxWidth:1200,mx:'auto',pb:4}}>
    <Typography color="text.secondary">Solicitudes de privacidad de la plataforma. Verifica la identidad por un canal seguro antes de actuar. Esta bandeja registra la atención; no elimina cuentas automáticamente.</Typography>
    <Stack direction={{xs:'column',sm:'row'}} spacing={2} alignItems={{sm:'center'}}>
      <TextField select label="Estado" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}} sx={{minWidth:220}}><MenuItem value="">Todos</MenuItem>{Object.entries(labels).map(([value,label])=><MenuItem key={value} value={value}>{label}</MenuItem>)}</TextField>
      <Button variant="outlined" onClick={()=>setRefresh(v=>v+1)} disabled={loading||saving}>Actualizar</Button>
    </Stack>
    {error&&<Alert severity="error">{error}</Alert>}{notice&&<Alert severity="success" onClose={()=>setNotice('')}>{notice}</Alert>}
    <Stack spacing={2} sx={{display:{xs:"flex",sm:"none"}}} aria-busy={loading}>
      {loading?<Typography role="status">Cargando solicitudes…</Typography>:rows.map(row=><Paper key={row.id} variant="outlined" sx={{p:2}}><Stack spacing={1.5}><Typography fontWeight={600}>{row.fullName}</Typography><Typography sx={{overflowWrap:"anywhere"}}>{row.email}</Typography><Stack direction="row" justifyContent="space-between" alignItems="center"><Chip size="small" label={labels[row.status]||row.status}/><IconButton aria-label={`Revisar solicitud de ${row.fullName}`} onClick={()=>open(row)} disabled={saving}><Icon name="edit" size={20}/></IconButton></Stack><Typography variant="body2" color="text.secondary">{new Date(row.createdAt).toLocaleDateString("es-PE",{timeZone:"America/Lima"})}</Typography></Stack></Paper>)}
      {!loading&&!rows.length&&<Typography>{error?"Listado no disponible. Usa Actualizar para reintentar.":"No hay solicitudes con este filtro."}</Typography>}
    </Stack>
    <TableContainer component={Paper} variant="outlined" aria-busy={loading} sx={{display:{xs:"none",sm:"block"}}}><Table size="small" aria-label="Solicitudes de privacidad"><TableHead><TableRow>{['Solicitante','Contacto','Recibida','Estado','Revisar'].map(label=><TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>
      {loading?<TableRow><TableCell colSpan={5}>Cargando solicitudes…</TableCell></TableRow>:!rows.length?<TableRow><TableCell colSpan={5}>{error?'Listado no disponible. Usa Actualizar para reintentar.':'No hay solicitudes con este filtro.'}</TableCell></TableRow>:rows.map(row=><TableRow key={row.id} hover selected={selected?.id===row.id}><TableCell>{row.fullName}</TableCell><TableCell sx={{overflowWrap:'anywhere'}}>{row.email}</TableCell><TableCell>{new Date(row.createdAt).toLocaleDateString('es-PE',{timeZone:'America/Lima'})}</TableCell><TableCell><Chip size="small" label={labels[row.status]||row.status}/></TableCell><TableCell><Tooltip title="Revisar solicitud"><IconButton aria-label={`Revisar solicitud de ${row.fullName}`} onClick={()=>open(row)} disabled={saving}><Icon name="edit" size={20}/></IconButton></Tooltip></TableCell></TableRow>)}
    </TableBody></Table></TableContainer>
    {!loading&&!error&&<Stack direction="row" spacing={2} alignItems="center"><Button disabled={page===0||saving} onClick={()=>setPage(p=>p-1)}>Anterior</Button><Typography>Página {page+1}</Typography><Button disabled={rows.length<20||saving} onClick={()=>setPage(p=>p+1)}>Siguiente</Button></Stack>}
    {selected&&<Paper component="form" onSubmit={save} variant="outlined" sx={{p:{xs:2,sm:3}}}><Stack spacing={3}>
      <Stack direction="row" justifyContent="space-between" alignItems="center"><Typography variant="h6" component="h2">Revisión de {selected.fullName}</Typography><Button onClick={()=>setSelected(null)} disabled={saving}>Cerrar</Button></Stack>
      <Box><Typography variant="subtitle2">Solicitud</Typography><Typography sx={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{selected.reason||'Sin detalle adicional.'}</Typography></Box>
      {transitions[selected.status]?<>
        <TextField select label="Siguiente estado" value={next} onChange={e=>setNext(e.target.value)} disabled={saving}>{transitions[selected.status].map(value=><MenuItem key={value} value={value}>{labels[value]}</MenuItem>)}</TextField>
        <TextField label="Referencia de verificación de identidad" helperText="Referencia interna del procedimiento seguro; no pegues documentos ni contraseñas." value={verification} onChange={e=>setVerification(e.target.value)} required={['UNDER_REVIEW','ANSWERED'].includes(next)} slotProps={{htmlInput:{maxLength:200,minLength:8}}} disabled={saving}/>
        <TextField label="Referencia de respuesta enviada" helperText="Registra el comprobante de la respuesta efectivamente enviada al solicitante." value={response} onChange={e=>setResponse(e.target.value)} required={['ANSWERED','REJECTED'].includes(next)} slotProps={{htmlInput:{maxLength:200,minLength:8}}} disabled={saving}/>
        <Button type="submit" variant="contained" disabled={saving} sx={{alignSelf:'flex-start'}}>{saving?'Guardando…':'Registrar revisión'}</Button>
      </>:<Alert severity="info">Solicitud cerrada. Verificación: {selected.verificationReference||'No registrada'}. Respuesta: {selected.responseReference||'No registrada'}.</Alert>}
    </Stack></Paper>}
  </Stack>;
}
