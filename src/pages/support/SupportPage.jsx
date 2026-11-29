import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Divider, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext';
import { createSupportTicket, listSupportTickets, getSupportTicket, replySupportTicket, changeSupportTicketStatus } from '../../api/supportApi';

const statusLabel = { OPEN: 'Abierto', IN_PROGRESS: 'En atención', RESOLVED: 'Resuelto' };
const dateLabel = value => value ? new Date(value).toLocaleString('es-PE', { timeZone: 'America/Lima' }) : '';
export default function SupportPage() {
  const { user, token } = useAuth();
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
  const replyAttempt = useRef(null);
  const createAttempt = useRef(null);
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
  const perform = async operation => {
    setBusy(true); setError(''); setNotice('');
    try { await operation(); setNotice('Solicitud actualizada.'); setRevision(value => value + 1); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  };
  const create = event => {
    event.preventDefault();
    perform(async () => {
      const payload = createAttempt.current || { ...draft, requestId: globalThis.crypto.randomUUID() };
      createAttempt.current = payload;
      try {
        const ticket = await createSupportTicket(payload, token);
        createAttempt.current = null;
        setSelected(ticket.id); setDraft({ subject: '', description: '' });
      } catch (failure) {
        if (failure.status >= 400 && failure.status < 500) createAttempt.current = null;
        throw failure;
      }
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
  return <Stack spacing={3} sx={{ maxWidth: 1100, mx: 'auto' }}>
    <Typography>Reporta problemas al utilizar GYM VIP y consulta las respuestas del equipo de soporte. Las incidencias de equipos o instalaciones se gestionan desde la sede.</Typography>
    {error && <Alert severity="error">{error}</Alert>}
    {notice && <Alert severity="success">{notice}</Alert>}
    {!operator && <Paper component="form" onSubmit={create} sx={{ p: 3 }}>
      <Stack spacing={2}>
        <Typography variant="h6">Nueva solicitud</Typography>
        <TextField required disabled={busy || Boolean(createAttempt.current)} label="Asunto" slotProps={{ htmlInput: { minLength: 4, maxLength: 140 } }} value={draft.subject} onChange={event => setDraft({ ...draft, subject: event.target.value })} />
        <TextField required disabled={busy || Boolean(createAttempt.current)} multiline minRows={3} label="Describe el problema" slotProps={{ htmlInput: { minLength: 12, maxLength: 4000 } }} value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} />
        {createAttempt.current && !busy && <Alert severity="info">El resultado anterior está pendiente de confirmar. Reintentar conserva el mismo identificador y contenido.</Alert>}
        <Button disabled={busy} type="submit" variant="contained">{createAttempt.current ? 'Reintentar solicitud' : 'Enviar solicitud'}</Button>
      </Stack>
    </Paper>}
    <Paper sx={{ p: 3 }}>
      <Stack spacing={2}>
        <Stack direction="row" justifyContent="space-between">
          <Typography variant="h6">Solicitudes de soporte</Typography>
          <Button onClick={() => setRevision(value => value + 1)} disabled={loading || busy}>Actualizar</Button>
        </Stack>
        {loading && <Typography role="status">Consultando solicitudes…</Typography>}
        {!loading && !tickets.length && !error && <Typography>No hay solicitudes disponibles.</Typography>}
        {tickets.map(ticket => <Button key={ticket.id} variant={selected === ticket.id ? 'contained' : 'outlined'} sx={{ justifyContent: 'flex-start', textAlign: 'left' }} onClick={() => setSelected(ticket.id)}>
          {ticket.subject} · {statusLabel[ticket.status] || ticket.status}
        </Button>)}
      </Stack>
    </Paper>
    {detail?.ticket && <Paper sx={{ p: 3 }}>
      <Stack spacing={2}>
        <Typography variant="h6">{detail.ticket.subject}</Typography>
        <Typography>{statusLabel[detail.ticket.status] || detail.ticket.status} · {dateLabel(detail.ticket.createdAt)} · Lima</Typography>
        <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{detail.ticket.description}</Typography>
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
          <TextField select label="Estado de atención" value={status} onChange={event => setStatus(event.target.value)}>
            <MenuItem value="IN_PROGRESS">En atención</MenuItem><MenuItem value="RESOLVED">Resuelto</MenuItem>
          </TextField>
          <TextField required multiline label="Motivo del cambio de estado" slotProps={{ htmlInput: { minLength: 8, maxLength: 2000 } }} value={reason} onChange={event => setReason(event.target.value)} />
          <Button disabled={busy} variant="outlined" type="submit">Guardar estado</Button>
        </Stack>}
      </Stack>
    </Paper>}
  </Stack>;
}
