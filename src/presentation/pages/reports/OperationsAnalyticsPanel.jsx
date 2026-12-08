import React, { useEffect, useMemo, useState } from 'react';
import { alpha } from '@mui/material/styles';
import { Alert, Box, Button, LinearProgress, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { hasPermission } from '../../../domain/policy/permissionsService.js';
import { analyticsInitialPeriod, analyticsQuery } from '../../../domain/model/operationsAnalytics.js';
import { operationsInsights } from '../../../domain/model/operationsInsights.js';
import { formatCurrencyPen } from '../../../shared/utils/formatters.js';

const todayLima = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const dateTime = value => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));

export default function OperationsAnalyticsPanel({ scope, onNavigate, actionBranchId }) {
  const { token, user } = useAuth();
  const service = useApplicationServices().operationsAnalytics;
  const context = useMemo(() => ({ organizationId: scope.organizationId, branchId: scope.branchId || '' }), [scope.organizationId, scope.branchId]);
  const [draft, setDraft] = useState(() => analyticsInitialPeriod(todayLima()));
  const [query, setQuery] = useState(draft), [revision, setRevision] = useState(0);
  const [state, setState] = useState({ loading: true, error: '', report: null });
  const [queryError, setQueryError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true, error: '', report: null });
    Promise.resolve().then(() => service.report(context, query, todayLima(), token, controller.signal))
      .then(report => { if (!controller.signal.aborted) setState({ loading: false, error: '', report }); })
      .catch(failure => { if (!controller.signal.aborted) setState({ loading: false, error: failure.message, report: null }); });
    return () => controller.abort();
  }, [service, context, query, token, revision]);

  const report = state.report;
  const insights = useMemo(() => report ? operationsInsights(report) : { items: [], omitted: 0 }, [report]);
  const heat = useMemo(() => new Map((report?.heatmap || []).map(cell => [cell.weekday + ':' + cell.hour, cell.visits])), [report]);
  const maximum = Math.max(1, ...(report?.heatmap || []).map(cell => cell.visits));
  const hasMoney = report?.branches.some(row => row.finance !== null);
  const hasInventory = report?.branches.some(row => row.quarantinedUnits !== null);
  const canActHere = Boolean(context.branchId && context.branchId === actionBranchId);
  const apply = event => {
    event.preventDefault();
    try { setQuery(analyticsQuery(draft, todayLima())); setQueryError(''); setRevision(value => value + 1); }
    catch (failure) { setQueryError(failure.message); }
  };

  return <Stack component="section" sx={{ gap: 3, minWidth: 0 }} aria-labelledby="operations-analytics-title">
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', gap: 2 }}>
      <Box><Typography id="operations-analytics-title" variant="h5">Control de operación y sedes</Typography><Typography color="text.secondary">Compara actividad y decide qué revisar. Solo se consulta el ámbito autorizado.</Typography></Box>
      <Button startIcon={<Icon name="refresh" />} disabled={state.loading} onClick={() => setRevision(value => value + 1)}>Actualizar indicadores</Button>
    </Stack>
    <Box component="form" onSubmit={apply} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr auto' }, gap: 2, alignItems: 'start' }}>
      <TextField type="date" required label="Desde (Lima)" value={draft.from} onChange={event => setDraft({ ...draft, from: event.target.value })} slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: todayLima(), min: '1900-01-01' } }} />
      <TextField type="date" required label="Hasta (Lima)" value={draft.until} onChange={event => setDraft({ ...draft, until: event.target.value })} slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: todayLima(), min: draft.from } }} />
      <Button variant="contained" type="submit" disabled={state.loading} startIcon={<Icon name="search" />}>Aplicar período</Button>
    </Box>
    <Typography variant="body2">Período aplicado: {query.from} a {query.until}. Hasta93 días. Las colas pendientes y las membresías se consultan a fecha actual.</Typography>
    {queryError && <Alert severity="warning">{queryError}</Alert>}
    {state.loading && <LinearProgress aria-label="Consultando indicadores operativos" />}
    {state.error && <Alert severity="error" action={<Button onClick={() => setRevision(value => value + 1)}>Reintentar</Button>}>{state.error} Los otros reportes siguen disponibles.</Alert>}
    {report && <>
      <Typography variant="body2" color="text.secondary">Consulta: {dateTime(report.generatedAt)} (Lima). Sedes activas autorizadas: {report.branches.length}.</Typography>
      {!report.branches.length && <Alert severity="info">No hay sedes activas dentro de este ámbito. No se muestran indicadores de otras empresas.</Alert>}
      {report.branches.length > 0 && <>
        <Box><Typography variant="h6" sx={{ mb: 1.5 }}>Qué revisar primero</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Orientación basada en reglas sobre esta consulta, sin IA generativa. No envía mensajes ni ejecuta cambios.</Typography>
          {!insights.items.length ? <Typography>No se detectan señales en estas reglas y datos disponibles. Esto no sustituye una revisión financiera o de cobertura.</Typography> : <Stack sx={{ gap: 2 }}>{insights.items.map(item => <Alert key={item.id} severity={item.severity} action={onNavigate && canActHere && item.branchId === context.branchId && hasPermission(user, item.permission) ? <Button onClick={() => onNavigate(item.target)} startIcon={<Icon name="eye" />}>Abrir revisión</Button> : undefined}>
            <Typography variant="subtitle2">{item.branchName}: {item.count} {item.label}</Typography><Typography variant="body2">{item.basis}</Typography>
          </Alert>)}</Stack>}
          {insights.omitted > 0 && <Typography variant="body2" sx={{ mt: 1.5 }}>Hay {insights.omitted} señales adicionales. Selecciona una sede para acotar la revisión.</Typography>}
        </Box>
        <Box><Typography variant="h6" sx={{ mb: 1.5 }}>Actividad y seguimiento</Typography>
          <TableContainer component={Paper} variant="outlined" tabIndex={0} aria-label="Comparación de actividad por sede, desplazamiento horizontal disponible"><Table size="small"><TableHead><TableRow>{['Sede', 'Miembros activos actuales', 'Asistencias del período', 'Visitantes únicos', 'Vencen en 7 días', 'Sin registro hace 14 días', ...(hasInventory ? ['Unidades retenidas actuales'] : [])].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead>
            <TableBody>{report.branches.map(row => <TableRow key={row.id}><TableCell component="th" scope="row">{row.name}</TableCell>{[row.activeMembers, row.attendance, row.uniqueVisitors, row.expiringMembers, row.withoutAttendance14Days].map((value, index) => <TableCell key={index}>{value}</TableCell>)}{hasInventory && <TableCell>{row.quarantinedUnits ?? 'Sin acceso'}</TableCell>}</TableRow>)}</TableBody>
          </Table></TableContainer>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>La asistencia se atribuye a la sede actual del miembro. No acredita sede física histórica ni ocupación. Vencimientos cuenta miembros activos con una membresía directa vigente que vence entre hoy y7 días; no suma beneficiarios como otra venta. Sin registro hace14 días es una señal de seguimiento, no una predicción de abandono.</Typography>
        </Box>
        <Box><Typography variant="h6" sx={{ mb: 1.5 }}>Asistencias por día y hora</Typography>
          <TableContainer component={Paper} variant="outlined" tabIndex={0} aria-label="Mapa de asistencias, desplázate para consultar todas las horas"><Table size="small" sx={{ minWidth: 1120 }}><caption>Conteos del período en hora Lima, agrupados por sede actual del miembro. Los números acompañan el color.</caption><TableHead><TableRow><TableCell>Día</TableCell>{Array.from({ length: 24 }, (_, hour) => <TableCell key={hour} align="center">{hour.toString().padStart(2, '0')}</TableCell>)}</TableRow></TableHead><TableBody>{weekdays.map((label, day) => <TableRow key={label}><TableCell component="th" scope="row">{label}</TableCell>{Array.from({ length: 24 }, (_, hour) => { const visits = heat.get((day + 1) + ':' + hour) || 0; return <TableCell key={hour} align="center" title={`${label}, ${hour}:00: ${visits} asistencias`} sx={{ fontVariantNumeric: 'tabular-nums', bgcolor: theme => visits ? alpha(theme.palette.primary.main, 0.08 + visits / maximum * 0.2) : 'background.paper' }}>{visits}</TableCell>; })}</TableRow>)}</TableBody></Table></TableContainer>
        </Box>
        {hasMoney && <Box><Typography variant="h6" sx={{ mb: 1.5 }}>Registro económico de prueba</Typography>
          <TableContainer component={Paper} variant="outlined" tabIndex={0} aria-label="Cobros y devoluciones del período"><Table size="small"><TableHead><TableRow>{['Sede', 'Cobrado', 'Devuelto', 'Cobros menos devoluciones', 'Arqueos con diferencia del período'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{report.branches.map(row => <TableRow key={row.id}><TableCell component="th" scope="row">{row.name}</TableCell>{row.finance ? <>{[row.finance.grossPen, row.finance.returnedPen, row.finance.balancePen].map((value, index) => <TableCell key={index}>{formatCurrencyPen(value)}</TableCell>)}<TableCell>{row.finance.cashClosuresWithVariance}</TableCell></> : <TableCell colSpan={4}>Sin acceso financiero</TableCell>}</TableRow>)}</TableBody></Table></TableContainer>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>Solo pedidos SANDBOX con registro común. Cada cobro y devolución usa su fecha de registro; no se suman movimientos de caja ni membresías. El saldo puede ser negativo por devoluciones de cobros anteriores. No es utilidad, comisión ni liquidación bancaria.</Typography>
          <Typography variant="subtitle1" sx={{ mt: 2, mb: 1 }}>Colas actuales, independientes del período</Typography><TableContainer component={Paper} variant="outlined" tabIndex={0}><Table size="small" aria-label="Pendientes financieros actuales"><TableHead><TableRow>{['Sede', 'Cobros en revisión', 'Verificados sin registro común', 'Cajas de prueba abiertas'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{report.branches.map(row => <TableRow key={row.id}><TableCell component="th" scope="row">{row.name}</TableCell>{row.finance ? [row.finance.reviewedPayments, row.finance.unregisteredOrders, row.finance.openCashRegisters].map((value, index) => <TableCell key={index}>{value}</TableCell>) : <TableCell colSpan={3}>Sin acceso financiero</TableCell>}</TableRow>)}</TableBody></Table></TableContainer>
        </Box>}
        <Alert severity="info">Emisión fiscal no disponible y liquidación bancaria no verificada. La constancia interna y el ticket de recojo siguen siendo documentos distintos de un CPE aceptado.</Alert>
        {onNavigate && <Stack sx={{ gap: 1.5 }}><Typography variant="subtitle1">Continúa la revisión</Typography><Typography variant="body2">{canActHere ? 'Se conserva la sede seleccionada; cada vista valida sus permisos.' : 'Selecciona una sede para abrir la revisión con el mismo contexto.'}</Typography><Stack direction="row" sx={{ gap: 1.5, flexWrap: 'wrap' }}>
          {hasPermission(user, 'payments.read') && <Button disabled={!canActHere} startIcon={<Icon name="eye" />} onClick={() => onNavigate('cash')}>Revisar finanzas</Button>}
          {hasPermission(user, 'inventory.read') && <Button disabled={!canActHere} startIcon={<Icon name="package" />} onClick={() => onNavigate('inventory')}>Revisar inventario</Button>}
          {hasPermission(user, 'members.read') && <Button disabled={!canActHere} startIcon={<Icon name="users" />} onClick={() => onNavigate('clients')}>Revisar miembros</Button>}
        </Stack></Stack>}
      </>}
    </>}
  </Stack>;
}
