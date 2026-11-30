import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Divider, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext';
import { createSupportTicket, listSupportTickets, getSupportTicket, replySupportTicket, changeSupportTicketStatus, uploadSupportAttachment, downloadSupportAttachment } from '../../api/supportApi';
import { SUPPORT_ATTACHMENT_ACCEPT, validateSupportFiles } from '../../services/supportAttachments';

const statusLabel = { OPEN: 'Abierto', IN_PROGRESS: 'En atención', RESOLVED: 'Resuelto' };
const dateLabel = value => value ? new Date(value).toLocaleString('es-PE', { timeZone: 'America/Lima' }) : '';
export default function SupportPage() {
  const { user, token } = useAuth();
  return <SupportWorkspace key={`${user?.id || user?.email}|${token}`} user={user} token={token} />;
}
function SupportWorkspace({ user, token }) {
  const operator = user?.roles?.some(role => ['SUPER_ADMIN', 'SOPORTE_PLATAFORMA'].includes(String(role).toUpperCase().replace(/^ROLE_/, '')));
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState('');
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [draft, setDraft] = useState({ subject: '', description: '' });
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('IN_PROGRESS');
  const [reason, setReason] = useState('');
  const [newFiles, setNewFiles] = useState([]);
  const [uploadQueue, setUploadQueue] = useState([]);
  const alive = useRef(true);
  const busyRef = useRef(false);
  const replyAttempt = useRef(null);
  const createAttempt = useRef(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setTickets([]);
    listSupportTickets(token, controller.signal)
      .then(value => { if (!controller.signal.aborted) setTickets(Array.isArray(value) ? value : []); })
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [token, revision]);
  useEffect(() => {
    setDetail(null); setMessage(''); setReason(''); replyAttempt.current = null;
    if (!selected) return undefined;
    const controller = new AbortController();
    getSupportTicket(selected, token, controller.signal)
      .then(value => { if (!controller.signal.aborted) setDetail(value); })
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [selected, token, revision]);
  const perform = async (operation, { refresh = true, successMessage = 'Solicitud actualizada.' } = {}) => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError(''); setNotice('');
    try { await operation(); if (alive.current) { setNotice(successMessage); if (refresh) setRevision(value => value + 1); } }
    catch (failure) { if (alive.current) setError(failure.message); }
    finally {
      busyRef.current = false;
      if (alive.current) setBusy(false);
    }
  };
  const upload = async entries => {
    let remaining = [...entries];
    setUploadQueue(remaining);
    for (const entry of entries) {
      if (!alive.current) return;
      try {
        await uploadSupportAttachment(entry.ticketId, entry.file, entry.requestId, token);
      } catch (failure) {
        throw new Error(`La solicitud se conserva. No se pudo adjuntar ${entry.file.name}: ${failure.message} Reintenta las capturas pendientes.`, { cause: failure });
      }
      if (!alive.current) return;
      remaining = remaining.filter(item => item.requestId !== entry.requestId);
      setUploadQueue(remaining);
      setRevision(value => value + 1);
    }
  };
  const create = event => {
    event.preventDefault();
    perform(async () => {
      const payload = createAttempt.current || { ...draft, requestId: globalThis.crypto.randomUUID() };
      createAttempt.current = payload;
      let ticket;
      try { ticket = await createSupportTicket(payload, token); }
      catch (failure) {
        if (failure.status >= 400 && failure.status < 500) createAttempt.current = null;
        throw failure;
      }
      if (!alive.current) return;
      createAttempt.current = null;
      setSelected(ticket.id); setDraft({ subject: '', description: '' }); setNewFiles([]);
      if (newFiles.length) await upload(newFiles.map(file => ({ file, ticketId: ticket.id, requestId: globalThis.crypto.randomUUID() })));
    });
  };
  const reply = event => {
    event.preventDefault();
    const payload = replyAttempt.current || { requestId: globalThis.crypto.randomUUID(), message: message.trim() };
    replyAttempt.current = payload;
    perform(async () => {
      try { await replySupportTicket(selected, payload, token); replyAttempt.current = null; }
      catch (failure) {
        if (failure.status >= 400 && failure.status < 500) replyAttempt.current = null;
        throw failure;
      }
    });
  };
  const selectFiles = (event, existing = 0, immediate = false) => {
    const files = Array.from(event.target.files || []); event.target.value = '';
    const validation = validateSupportFiles(files, existing);
    if (validation) { setError(validation); return; }
    setError('');
    if (immediate && files.length) perform(() => upload(files.map(file => ({ file, ticketId: selected, requestId: globalThis.crypto.randomUUID() }))));
    else setNewFiles(files);
  };
  const download = attachment => perform(async () => {
    const blob = await downloadSupportAttachment(selected, attachment.id, token);
    if (!alive.current) return;
    // Temporary browser download handle; persistent references are server attachment IDs.
    const url = URL.createObjectURL(blob); const link = document.createElement('a');
    link.href = url; link.download = attachment.fileName; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, { refresh: false, successMessage: 'Descarga iniciada.' });
  return <Stack spacing={3} sx={{ maxWidth: 1100, mx: 'auto' }}>
    <Typography>Reporta problemas al utilizar GYM VIP y consulta las respuestas del equipo de soporte. Las incidencias de equipos o instalaciones se gestionan desde la sede.</Typography>
    {error && <Alert severity="error">{error}</Alert>}
    {notice && <Alert severity="success">{notice}</Alert>}
    {Boolean(uploadQueue.length) && <Alert severity="warning" action={<Button disabled={busy} onClick={() => perform(() => upload(uploadQueue))}>Reintentar capturas</Button>}>
      {uploadQueue.length} captura(s) pendientes: {uploadQueue.map(item => item.file.name).join(', ')}. Conserva esta página abierta para reintentar.
    </Alert>}
    {uploadQueue.map(entry => <Button key={entry.requestId} disabled={busy} onClick={() => setUploadQueue(queue => queue.filter(item => item.requestId !== entry.requestId))}>Quitar captura pendiente: {entry.file.name}</Button>)}
    {!operator && <Paper component="form" onSubmit={create} sx={{ p: 3 }}>
      <Stack spacing={2}>
        <Typography variant="h6">Nueva solicitud</Typography>
        <TextField required disabled={busy || Boolean(createAttempt.current)} label="Asunto" slotProps={{ htmlInput: { minLength: 4, maxLength: 140 } }} value={draft.subject} onChange={event => setDraft({ ...draft, subject: event.target.value })} />
        <TextField required disabled={busy || Boolean(createAttempt.current)} multiline minRows={3} label="Describe el problema" slotProps={{ htmlInput: { minLength: 12, maxLength: 4000 } }} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} />
        <Button component="label" variant="outlined" disabled={busy || Boolean(createAttempt.current)}>
          Adjuntar capturas
          <input type="file" multiple hidden accept={SUPPORT_ATTACHMENT_ACCEPT} onChange={event => selectFiles(event)} />
        </Button>
        <Typography variant="caption">PNG o JPEG · máximo 5 MB por captura y 5 por solicitud. Evita incluir contraseñas o datos de otras personas.</Typography>
        {newFiles.map((file, index) => <Stack direction="row" spacing={1} key={`${file.name}-${index}`} alignItems="center"><Typography variant="body2" sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>{file.name}</Typography><Button disabled={busy || Boolean(createAttempt.current)} onClick={() => setNewFiles(files => files.filter((_, position) => position !== index))}>Quitar</Button></Stack>)}
        {createAttempt.current && !busy && <Alert severity="info">El resultado anterior está pendiente de confirmar. Reintentar conserva el mismo identificador y contenido.</Alert>}
        <Button disabled={busy || Boolean(uploadQueue.length)} type="submit" variant="contained">{createAttempt.current ? 'Reintentar solicitud' : 'Enviar solicitud'}</Button>
      </Stack>
    </Paper>}
    <Paper sx={{ p: 3 }}>
      <Stack spacing={2}>
        <Stack direction="row" justifyContent="space-between" flexWrap="wrap">
          <Typography variant="h6">Solicitudes de soporte</Typography>
          <Button onClick={() => setRevision(value => value + 1)} disabled={loading || busy}>Actualizar</Button>
        </Stack>
        {loading && <Typography role="status">Consultando solicitudes…</Typography>}
        {!loading && !tickets.length && !error && <Typography>No hay solicitudes disponibles.</Typography>}
        {tickets.map(ticket => <Button disabled={busy} key={ticket.id} variant={selected === ticket.id ? 'contained' : 'outlined'} sx={{ justifyContent: 'flex-start', textAlign: 'left', overflowWrap: 'anywhere' }} onClick={() => setSelected(ticket.id)}>
          {ticket.subject} · {statusLabel[ticket.status] || ticket.status}
        </Button>)}
      </Stack>
    </Paper>
    {detail?.ticket && <Paper sx={{ p: 3 }}>
      <Stack spacing={2}>
        <Typography variant="h6" sx={{ overflowWrap: 'anywhere' }}>{detail.ticket.subject}</Typography>
        <Typography>{statusLabel[detail.ticket.status] || detail.ticket.status} · {dateLabel(detail.ticket.createdAt)} · Lima</Typography>
        <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{detail.ticket.description}</Typography>
        <Typography component="h3" variant="subtitle1">Capturas de la solicitud</Typography>
        {(detail.attachments || []).map(item => <Button key={item.id} disabled={busy} onClick={() => download(item)} sx={{ justifyContent: 'flex-start', overflowWrap: 'anywhere' }}>Descargar {item.fileName} · {Math.ceil(item.sizeBytes / 1024)} KB</Button>)}
        {!detail.attachments?.length && <Typography variant="body2" color="text.secondary">Todavía no hay capturas adjuntas.</Typography>}
        <Button component="label" variant="outlined" disabled={busy || Boolean(uploadQueue.length) || (detail.attachments?.length || 0) >= 5}>
          Agregar capturas
          <input type="file" multiple hidden accept={SUPPORT_ATTACHMENT_ACCEPT} onChange={event => selectFiles(event, detail.attachments?.length || 0, true)} />
        </Button>
        <Typography variant="caption">PNG o JPEG · hasta 5 MB cada una · máximo 5 por solicitud.</Typography>
        <Divider />
        {(detail.messages || []).map(item => <Stack key={item.id} spacing={1}>
          <Typography variant="caption">{dateLabel(item.createdAt)} · Lima</Typography>
          <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{item.message}</Typography>
        </Stack>)}
        <Stack component="form" onSubmit={reply} spacing={2}>
          <TextField required multiline minRows={2} disabled={busy || Boolean(replyAttempt.current)} label="Respuesta o información adicional" slotProps={{ htmlInput: { minLength: 2, maxLength: 4000 } }} value={message} onChange={event => setMessage(event.target.value)} />
          {replyAttempt.current && !busy && <Alert severity="info">La confirmación está pendiente. Reintentar conserva el mismo mensaje e identificador.</Alert>}
          <Button disabled={busy || !message.trim()} type="submit" variant="contained">{replyAttempt.current ? 'Reintentar respuesta' : 'Enviar respuesta'}</Button>
        </Stack>
        {operator && <Stack component="form" onSubmit={event => { event.preventDefault(); perform(() => changeSupportTicketStatus(selected, { status, reason: reason.trim() }, token)); }} spacing={2}>
          <TextField select disabled={busy} label="Estado de atención" value={status} onChange={event => setStatus(event.target.value)}>
            <MenuItem value="IN_PROGRESS">En atención</MenuItem><MenuItem value="RESOLVED">Resuelto</MenuItem>
          </TextField>
          <TextField required disabled={busy} multiline label="Motivo del cambio de estado" slotProps={{ htmlInput: { minLength: 8, maxLength: 2000 } }} value={reason} onChange={event => setReason(event.target.value)} />
          <Button disabled={busy} variant="outlined" type="submit">Guardar estado</Button>
        </Stack>}
      </Stack>
    </Paper>}
  </Stack>;
}
