import React, { useMemo, useState } from 'react';
import { Alert, Button, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { hasPermission } from '../../../domain/policy/permissionsService.js';
import { shiftResource } from '../../../domain/model/scheduleChanges.js';
import { Icon } from '../common/Icons.jsx';
import ScheduleChangeDialog from './ScheduleChangeDialog.jsx';
export default function ShiftScheduleTable({ items, scope, loading, onChanged }) {
  const { user } = useAuth(), [target, setTarget] = useState(null), manage = hasPermission(user, 'employees.create');
  const parsed = useMemo(() => { try { return { items: items.map(row => shiftResource(row, scope)) }; } catch (e) { return { items: [], error: e.message }; } }, [items, scope.organizationId, scope.branchId]);
  const selected = parsed.items.find(row => row.id === target?.id) || target?.resource;
  return <Stack sx={{ gap: 2, minWidth: 0 }}><Typography variant="h6">Turnos registrados</Typography><Typography variant="body2">No se pueden modificar turnos terminados. Cancelar conserva el registro y exige mantener cobertura de las citas y clases que dependan de él.</Typography>{parsed.error && <Alert severity="error">{parsed.error}</Alert>}{!loading && !parsed.error && parsed.items.length === 0 && <Typography>No hay turnos registrados en esta sede.</Typography>}
    {parsed.items.length > 0 && <TableContainer tabIndex={0}><Table size="small" aria-label="Turnos e historial"><TableHead><TableRow>{['Colaborador', 'Fecha (Lima)', 'Entrada / salida', 'Estado', 'Observaciones', 'Acciones'].map(t => <TableCell key={t}>{t}</TableCell>)}</TableRow></TableHead><TableBody>{parsed.items.map(r => <TableRow key={r.id}><TableCell>{r.label}</TableCell><TableCell>{r.shiftDate}</TableCell><TableCell>{r.startTime} a {r.endTime}{r.endTime < r.startTime ? ' del día siguiente' : ''}</TableCell><TableCell>{r.status === 'PROGRAMADO' ? 'Programado' : r.status === 'CANCELADO' ? 'Cancelado' : r.status}</TableCell><TableCell sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{r.notes || 'Sin observaciones'}</TableCell><TableCell><Stack sx={{ gap: 1.5 }}><Button startIcon={<Icon name="eye" />} disabled={loading} onClick={() => setTarget({ id: r.id, resource: r, action: '' })}>Ver historial</Button>{manage && r.canEdit && <Button startIcon={<Icon name="edit" />} disabled={loading} onClick={() => setTarget({ id: r.id, resource: r, action: 'EDIT' })}>Editar</Button>}{manage && r.canCancel && <Button color="error" startIcon={<Icon name="x-circle" />} disabled={loading} onClick={() => setTarget({ id: r.id, resource: r, action: 'CANCEL' })}>Cancelar turno</Button>}</Stack></TableCell></TableRow>)}</TableBody></Table></TableContainer>}
    {target && selected && <ScheduleChangeDialog kind="SHIFT" scope={scope} resource={selected} initialAction={target.action} canManage={manage} onClose={() => setTarget(null)} onChanged={onChanged} />}
  </Stack>;
}
