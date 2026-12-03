import React, { useState } from 'react';
import { Box, Button, Chip, IconButton, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import { Icon } from '../../components/common/Icons.jsx';
import { filterSupportTickets } from '../../model/supportTicketPresentation.js';
import { formatLimaDateTime } from '../../../domain/usecase/bellNotifications.js';

const labels = { OPEN: 'Abierto', IN_PROGRESS: 'En atención', RESOLVED: 'Resuelto' };
export default function SupportTicketTable({ tickets, loading, error, busy, selected, onSelect, onEdit, onDelete, onCreate, onRefresh }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const rows = filterSupportTickets(tickets, search, status);
  return <Paper sx={{ p: { xs: 2, sm: 3 } }}>
    <Stack sx={{ gap: 3 }}>
      <Stack direction={{xs:"column",sm:"row"}} sx={{ gap: 2, justifyContent: 'space-between', alignItems: {xs:'stretch',sm:'center'} }}>
        <Typography component="h2" variant="h6">Solicitudes de soporte</Typography>
        <Stack direction="row" sx={{gap:1,flexWrap:"wrap",justifyContent:"flex-end"}}><Button onClick={onRefresh} disabled={loading || busy}>Actualizar</Button>{onCreate && <Button variant="contained" onClick={onCreate} disabled={busy}>Agregar solicitud</Button>}</Stack>
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2 }}>
        <TextField size="small" fullWidth label="Buscar por asunto o contacto" value={search} onChange={event => setSearch(event.target.value)} />
        <TextField size="small" select label="Estado" value={status} onChange={event => setStatus(event.target.value)} sx={{ minWidth: { sm: 180 } }}>
          <MenuItem value="">Todos los estados</MenuItem>
          {Object.entries(labels).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
        </TextField>
      </Stack>
      {loading ? <Typography role="status">Consultando solicitudes…</Typography> : error ? <Typography color="text.secondary">El listado no está disponible. Reintenta la consulta.</Typography> : !rows.length ? <Typography>{tickets.length ? 'No hay solicitudes con estos filtros.' : 'No hay solicitudes disponibles.'}</Typography> : <>
        <Typography variant="body2" color="text.secondary">{rows.length} de {tickets.length} solicitudes cargadas · Fechas en Lima</Typography>
        <TableContainer sx={{ maxWidth: '100%', overflowX: 'auto' }}>
          <Table size="small" aria-label="Solicitudes de soporte" sx={{ minWidth: 820, tableLayout: 'auto' }}>
            <TableHead><TableRow><TableCell>Asunto</TableCell><TableCell>Estado</TableCell><TableCell>Creación</TableCell><TableCell>Última actividad</TableCell><TableCell align="right" sx={{position:"sticky",right:0,bgcolor:"background.paper",whiteSpace:"nowrap",zIndex:1}}>Acciones</TableCell></TableRow></TableHead>
            <TableBody>{rows.map(ticket => <TableRow key={ticket.id} selected={selected === ticket.id}>
              <TableCell sx={{ minWidth: 220, maxWidth: 320 }}><Typography variant="body2" sx={{ overflowWrap: 'anywhere', fontWeight: 600 }}>{ticket.subject}</Typography>
                {ticket.organizationName && <Box component="span" sx={{ display: 'block', color: 'text.secondary', mt: 0.5 }}>{ticket.organizationName}</Box>}
              </TableCell>
              <TableCell><Chip size="small" variant="outlined" label={labels[ticket.status] || ticket.status} color={ticket.status === 'RESOLVED' ? 'success' : ticket.status === 'OPEN' ? 'warning' : 'info'} /></TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>{ticket.createdAt ? formatLimaDateTime(ticket.createdAt) : 'Sin fecha'}</TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>{ticket.updatedAt || ticket.createdAt ? formatLimaDateTime(ticket.updatedAt || ticket.createdAt) : 'Sin fecha'}</TableCell>
              <TableCell align="right" sx={{position:"sticky",right:0,bgcolor:"background.paper",whiteSpace:"nowrap",zIndex:1}}><Tooltip title="Abrir solicitud"><span><IconButton color="primary" aria-label={`Abrir solicitud: ${ticket.subject}`} disabled={busy} onClick={() => onSelect(ticket.id)}><Icon name="eye" size={20} /></IconButton></span></Tooltip>
              {ticket.capabilities?.canEdit && <Tooltip title="Editar solicitud"><span><IconButton aria-label={`Editar solicitud: ${ticket.subject}`} disabled={busy} onClick={()=>onEdit(ticket.id)}><Icon name="edit" size={20}/></IconButton></span></Tooltip>}
              {ticket.capabilities?.canDelete && <Tooltip title="Eliminar solicitud"><span><IconButton color="error" aria-label={`Eliminar solicitud: ${ticket.subject}`} disabled={busy} onClick={()=>onDelete(ticket.id)}><Icon name="trash" size={20}/></IconButton></span></Tooltip>}
              </TableCell>
            </TableRow>)}</TableBody>
          </Table>
        </TableContainer>
      </>}
    </Stack>
  </Paper>;
}
