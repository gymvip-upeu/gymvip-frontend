import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';


import SupportTicketTable from './SupportTicketTable.jsx';
import { SUPPORT_ATTACHMENT_ACCEPT, validateSupportFiles } from '../../../domain/policy/supportAttachments.js';
import { formatLimaDateTime } from '../../../domain/usecase/bellNotifications.js';
const labels={OPEN:'Abierto',IN_PROGRESS:'En atención',RESOLVED:'Resuelto'};
export default function SupportPage(){const {user,token}=useAuth();return <SupportWorkspace key={`${user?.id||user?.email}|${token}`} user={user} token={token}/>;}
function SupportWorkspace({user,token}){
  const { listSupportTickets, getSupportTicket, uploadSupportAttachment, createSupportTicket, replySupportTicket, downloadSupportAttachment, deleteSupportTicket, updateSupportTicket, changeSupportTicketStatus } = useApplicationServices().support;
  const { listLicensesApi } = useApplicationServices().saasPlatform;

 const roles=(user?.roles||[]).map(role=>String(role).replace(/^ROLE_/,''));
 const operator=roles.some(role=>['SUPER_ADMIN','SOPORTE_PLATAFORMA'].includes(role));
 const platform=roles.includes('SUPER_ADMIN');
 const [tickets,setTickets]=useState([]),[selected,setSelected]=useState(''),[mode,setMode]=useState(''),[detail,setDetail]=useState(null);
 const [loading,setLoading]=useState(true),[detailLoading,setDetailLoading]=useState(false),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 const [error,setError]=useState(''),[listError,setListError]=useState(''),[notice,setNotice]=useState('');
 const [draft,setDraft]=useState({subject:'',description:''}),[editDraft,setEditDraft]=useState({subject:'',description:''});
 const [message,setMessage]=useState(''),[status,setStatus]=useState('IN_PROGRESS'),[reason,setReason]=useState(''),[deleteReason,setDeleteReason]=useState('');
 const [companies,setCompanies]=useState([]),[companyId,setCompanyId]=useState(''),[companyError,setCompanyError]=useState('');
 const [files,setFiles]=useState([]),[queue,setQueue]=useState([]);
 const alive=useRef(true), busyRef=useRef(false), createAttempt=useRef(null),replyAttempt=useRef(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{const c=new AbortController();setLoading(true);setListError('');
  listSupportTickets(token,c.signal).then(rows=>{if(!c.signal.aborted)setTickets(Array.isArray(rows)?rows:[]);})
   .catch(e=>{if(!c.signal.aborted)setListError(e.message);}).finally(()=>{if(!c.signal.aborted)setLoading(false);});return()=>c.abort();
 },[token,revision]);
 useEffect(()=>{setDetail(null);setMessage('');setReason('');replyAttempt.current=null;if(!selected)return undefined;
  const c=new AbortController();setDetailLoading(true);
  getSupportTicket(selected,token,c.signal).then(value=>{if(!c.signal.aborted){setDetail(value);setEditDraft({subject:value.ticket.subject,description:value.ticket.description});setStatus(value.ticket.status==='RESOLVED'?'RESOLVED':'IN_PROGRESS');}})
   .catch(e=>{if(!c.signal.aborted)setError(e.message);}).finally(()=>{if(!c.signal.aborted)setDetailLoading(false);});return()=>c.abort();
 },[selected,token,revision]);
 useEffect(()=>{if(!platform||mode!=='create')return undefined;const c=new AbortController();setCompanyError('');
  listLicensesApi(token).then(rows=>{if(!c.signal.aborted)setCompanies([...new Map(rows.map(row=>[row.organizationId,row])).values()]);})
   .catch(()=>{if(!c.signal.aborted)setCompanyError('No se pudieron consultar las empresas. Cierra y vuelve a abrir el formulario.');});return()=>c.abort();
 },[platform,mode,token]);
 const open=(id,nextMode)=>{if(id!==selected)setDetail(null);setError('');setNotice('');setDeleteReason('');setSelected(id);setMode(nextMode);};
 const close=()=>{if(busy)return;setMode('');setSelected('');setError('');setNotice('');setDeleteReason('');};
 const perform=async(operation,refresh=true,success='Solicitud actualizada.')=>{if(busyRef.current)return;busyRef.current=true;setBusy(true);setError('');setNotice('');
  try{await operation();if(alive.current){setNotice(success);if(refresh)setRevision(n=>n+1);}}
  catch(e){if(alive.current)setError(e.message);}finally{busyRef.current=false;if(alive.current)setBusy(false);}
 };
 const upload=async(entries)=>{let remaining=[...entries];setQueue(remaining);for(const entry of entries){if(!alive.current)return;
  try{await uploadSupportAttachment(entry.ticketId,entry.file,entry.requestId,token);}catch(e){throw new Error(`La solicitud se conserva. No se pudo adjuntar ${entry.file.name}. Reintenta las capturas pendientes.`,{cause:e});}
  if(!alive.current)return;remaining=remaining.filter(item=>item.requestId!==entry.requestId);setQueue(remaining);
 }};
 const pickFiles=(event,existing=0,immediate=false)=>{const selectedFiles=Array.from(event.target.files||[]);event.target.value='';const validation=validateSupportFiles(selectedFiles,existing);
  if(validation){setError(validation);return;}if(immediate&&selectedFiles.length)perform(()=>upload(selectedFiles.map(file=>({file,ticketId:selected,requestId:crypto.randomUUID()}))));else setFiles(selectedFiles);
 };
 const create=event=>{event.preventDefault();perform(async()=>{
  const payload=createAttempt.current||{...draft,...(platform?{organizationId:companyId}:{}),requestId:crypto.randomUUID()};createAttempt.current=payload;
  let ticket;try{ticket=await createSupportTicket(payload,token);}catch(e){if(e.status>=400&&e.status<500)createAttempt.current=null;throw e;}
  if(!alive.current)return;createAttempt.current=null;setSelected(ticket.id);setMode('view');setDraft({subject:'',description:''});setFiles([]);
  if(files.length)await upload(files.map(file=>({file,ticketId:ticket.id,requestId:crypto.randomUUID()})));
 });};
 const reply=event=>{event.preventDefault();const payload=replyAttempt.current||{requestId:crypto.randomUUID(),message:message.trim()};replyAttempt.current=payload;
  perform(async()=>{try{await replySupportTicket(selected,payload,token);replyAttempt.current=null;}catch(e){if(e.status>=400&&e.status<500)replyAttempt.current=null;throw e;}});
 };
 const download=attachment=>perform(async()=>{const blob=await downloadSupportAttachment(selected,attachment.id,token);if(!alive.current)return;
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=attachment.fileName;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 },false,'Descarga iniciada.');
 const attachmentInput=(onChange)=><input hidden multiple type="file" accept={SUPPORT_ATTACHMENT_ACCEPT} onChange={onChange}/>;
 return <Stack sx={{gap:3,maxWidth:1100,mx:'auto',minWidth:0}}>
  <Typography>Reporta problemas al utilizar GYM VIP y consulta las respuestas del equipo de soporte. Las incidencias de equipos o instalaciones se gestionan desde la sede.</Typography>
  {listError&&<Alert severity="error">{listError}</Alert>}
  {!mode&&notice&&<Alert severity="success">{notice}</Alert>}
  {queue.length>0&&<Alert severity="warning" action={<Button disabled={busy} onClick={()=>perform(()=>upload(queue))}>Reintentar capturas</Button>}>{queue.length} captura(s) pendientes. Conserva esta página abierta para reintentar.</Alert>}
  {queue.map(entry=><Button key={entry.requestId} disabled={busy} onClick={()=>setQueue(items=>items.filter(item=>item.requestId!==entry.requestId))}>Quitar captura pendiente: {entry.file.name}</Button>)}
  <SupportTicketTable tickets={tickets} loading={loading} error={listError} busy={busy} selected={selected}
   onSelect={id=>open(id,'view')} onEdit={id=>open(id,'edit')} onDelete={id=>open(id,'delete')}
   onCreate={!operator||platform?()=>open('','create'):undefined} onRefresh={()=>setRevision(n=>n+1)}/>
  <Dialog open={Boolean(mode)} onClose={busy?undefined:close} fullWidth maxWidth={mode==='view'?'md':'sm'} aria-labelledby="support-dialog-title">
   <DialogTitle id="support-dialog-title">{({view:'Detalle de solicitud',edit:'Editar y gestionar solicitud',create:'Agregar solicitud',delete:'Eliminar solicitud'})[mode]}</DialogTitle>
   <DialogContent><Stack sx={{gap:3,pt:1}}>
    {error&&<Alert severity="error">{error}</Alert>}{notice&&<Alert severity="success">{notice}</Alert>}
    {mode==='create'&&<Stack component="form" onSubmit={create} sx={{gap:2}}>
     {platform&&<TextField select required fullWidth label="Empresa de la solicitud" value={companyId} disabled={busy||Boolean(createAttempt.current)} onChange={e=>setCompanyId(e.target.value)}>{companies.map(company=><MenuItem key={company.organizationId} value={company.organizationId}>{company.organizationName}</MenuItem>)}</TextField>}
     {companyError&&<Alert severity="error">{companyError}</Alert>}
     <TextField required label="Asunto" value={draft.subject} disabled={busy||Boolean(createAttempt.current)} onChange={e=>setDraft({...draft,subject:e.target.value})} slotProps={{htmlInput:{minLength:4,maxLength:140}}}/>
     <TextField required multiline minRows={3} label="Describe el problema" value={draft.description} disabled={busy||Boolean(createAttempt.current)} onChange={e=>setDraft({...draft,description:e.target.value})} slotProps={{htmlInput:{minLength:12,maxLength:4000}}}/>
     <Button component="label" variant="outlined" disabled={busy||Boolean(createAttempt.current)}>Adjuntar capturas{attachmentInput(e=>pickFiles(e))}</Button>
     <Typography variant="caption">PNG o JPEG · hasta 5 MB cada una · máximo 5. Evita datos privados y contraseñas.</Typography>
     {files.map((file,index)=><Stack direction="row" sx={{gap:1}} key={`${file.name}-${index}`}><Typography sx={{overflowWrap:'anywhere'}}>{file.name}</Typography><Button disabled={busy||Boolean(createAttempt.current)} onClick={()=>setFiles(items=>items.filter((_,i)=>i!==index))}>Quitar</Button></Stack>)}
     {createAttempt.current&&!busy&&<Alert severity="info">Reintentar conserva el mismo identificador y contenido.</Alert>}
     <Button type="submit" variant="contained" disabled={busy||Boolean(queue.length)||(platform&&!companyId)}>{createAttempt.current?'Reintentar solicitud':'Crear solicitud'}</Button>
    </Stack>}
    {selected&&detailLoading&&<Typography role="status">Consultando solicitud…</Typography>}
    {selected&&!detailLoading&&!detail&&<Button onClick={()=>{setError('');setRevision(n=>n+1);}}>Reintentar detalle</Button>}
    {detail?.ticket&&mode==='delete'&&<Stack component="form" sx={{gap:2}} onSubmit={e=>{e.preventDefault();perform(async()=>{await deleteSupportTicket(selected,deleteReason.trim(),token);if(alive.current){setMode('');setSelected('');}});}}>
     <Typography>Se retirará «{detail.ticket.subject}» de las bandejas. El historial de atención y auditoría se conserva.</Typography>
     <TextField required multiline minRows={2} label="Motivo de eliminación" value={deleteReason} onChange={e=>setDeleteReason(e.target.value)} slotProps={{htmlInput:{minLength:8,maxLength:800}}}/>
     <Button type="submit" color="error" variant="contained" disabled={busy||!detail.ticket.capabilities?.canDelete}>Eliminar solicitud</Button>
    </Stack>}
    {detail?.ticket&&['view','edit'].includes(mode)&&<Stack sx={{gap:2.5}}>
     <Typography variant="h6" sx={{overflowWrap:'anywhere'}}>{detail.ticket.subject}</Typography>
     <Typography variant="body2">{labels[detail.ticket.status]||detail.ticket.status} · {formatLimaDateTime(detail.ticket.createdAt)}</Typography>
     {mode==='edit'&&detail.ticket.capabilities?.canEdit&&<Stack component="form" sx={{gap:2}} onSubmit={e=>{e.preventDefault();perform(()=>updateSupportTicket(selected,editDraft,token));}}>
      <TextField required label="Asunto" value={editDraft.subject} onChange={e=>setEditDraft({...editDraft,subject:e.target.value})} slotProps={{htmlInput:{minLength:4,maxLength:140}}}/>
      <TextField required multiline minRows={3} label="Descripción" value={editDraft.description} onChange={e=>setEditDraft({...editDraft,description:e.target.value})} slotProps={{htmlInput:{minLength:12,maxLength:4000}}}/>
      <Button type="submit" variant="contained" disabled={busy}>Guardar cambios</Button>
     </Stack>}
     <Typography sx={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{detail.ticket.description}</Typography>
     <Typography component="h3" variant="subtitle1">Capturas de la solicitud</Typography>
     {(detail.attachments||[]).map(item=><Button key={item.id} disabled={busy} onClick={()=>download(item)} sx={{justifyContent:'flex-start',overflowWrap:'anywhere'}}>Descargar {item.fileName} · {Math.ceil(item.sizeBytes/1024)} KB</Button>)}
     {!detail.attachments?.length&&<Typography variant="body2" color="text.secondary">Todavía no hay capturas adjuntas.</Typography>}
     {mode==='edit'&&<Button component="label" variant="outlined" disabled={busy||Boolean(queue.length)||(detail.attachments?.length||0)>=5}>Agregar capturas{attachmentInput(e=>pickFiles(e,detail.attachments?.length||0,true))}</Button>}
     <Divider/>
     {(detail.messages||[]).map(item=><Stack key={item.id} sx={{gap:1}}><Typography variant="caption">{formatLimaDateTime(item.createdAt)}</Typography><Typography sx={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{item.message}</Typography></Stack>)}
     {mode==='edit'&&<Stack component="form" onSubmit={reply} sx={{gap:2}}>
      <TextField required multiline minRows={2} label="Respuesta o información adicional" value={message} disabled={busy||Boolean(replyAttempt.current)} onChange={e=>setMessage(e.target.value)} slotProps={{htmlInput:{minLength:2,maxLength:4000}}}/>
      <Button type="submit" variant="contained" disabled={busy||!message.trim()}>{replyAttempt.current?'Reintentar respuesta':'Enviar respuesta'}</Button>
     </Stack>}
     {mode==='edit'&&operator&&<Stack component="form" sx={{gap:2}} onSubmit={e=>{e.preventDefault();perform(()=>changeSupportTicketStatus(selected,{status,reason:reason.trim()},token));}}>
      <TextField select label="Estado de atención" value={status} disabled={busy} onChange={e=>setStatus(e.target.value)}><MenuItem value="IN_PROGRESS">En atención</MenuItem><MenuItem value="RESOLVED">Resuelto</MenuItem></TextField>
      <TextField required multiline label="Motivo del cambio de estado" value={reason} disabled={busy} onChange={e=>setReason(e.target.value)} slotProps={{htmlInput:{minLength:8,maxLength:2000}}}/>
      <Button type="submit" variant="outlined" disabled={busy}>Guardar estado</Button>
     </Stack>}
    </Stack>}
   </Stack></DialogContent>
   <DialogActions sx={{p:3,gap:1.5}}><Button disabled={busy} onClick={close}>Cerrar</Button>{mode==='view'&&detail?.ticket&&<Button variant="contained" onClick={()=>setMode('edit')}>Responder o gestionar</Button>}</DialogActions>
  </Dialog>
 </Stack>;
}
