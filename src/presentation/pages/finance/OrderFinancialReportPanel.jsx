import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, LinearProgress, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import { FINANCE_METHODS, financialReportQuery } from '../../../domain/model/orderFinance.js';
import { Icon } from '../../components/common/Icons.jsx';
import { formatCurrencyPen } from '../../../shared/utils/formatters.js';

function initialQuery() {
  const until = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Lima' });
  return { from: new Date(Date.parse(until) - 7 * 86400000).toISOString().slice(0, 10), until, source: 'ALL', method: 'ALL' };
}
const time = value => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
export default function OrderFinancialReportPanel({ scope, token }) {
  const { orderFinance: service } = useApplicationServices();
  const [filters, setFilters] = useState(initialQuery), [applied, setApplied] = useState(filters);
  const [value, setValue] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState(''), [refresh, setRefresh] = useState(0);
  const [page, setPage] = useState(0), [exporting, setExporting] = useState(false), [exportError, setExportError] = useState('');
  const exportRequest = useRef(null), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; exportRequest.current?.abort(); }; }, []);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(''); setExportError('');
    service.report(scope, applied, token, controller.signal).then(result => { if (!controller.signal.aborted) { setValue(result); setPage(0); } })
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [service, scope, applied, token, refresh]);
  function apply(event) {
    event.preventDefault();
    try { setApplied(financialReportQuery(filters)); }
    catch (failure) { setError(failure.message); }
  }
  async function exportCsv() {
    if (exporting || loading || error || !value?.canExport) return;
    const controller = new AbortController(); exportRequest.current = controller; setExporting(true); setExportError('');
    try { await service.exportReport(scope, applied, token, controller.signal); }
    catch (failure) { if (mounted.current && !controller.signal.aborted) setExportError(failure.message); }
    finally { if (mounted.current) setExporting(false); }
  }
  const rows = value?.rows.slice(page * 25, (page + 1) * 25) || [];
  return <Stack component="section" sx={{ gap: 2.5, minWidth: 0 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between' }}><Typography variant="h6">Reporte financiero · app y POS</Typography><Stack direction="row" sx={{ gap: 1.5, flexWrap: 'wrap' }}>
      <Button disabled={loading || exporting} onClick={() => setRefresh(number => number + 1)} startIcon={<Icon name="refresh" />}>Actualizar reporte</Button>
      {value?.canExport && <Button variant="outlined" disabled={loading || exporting || Boolean(error)} onClick={exportCsv} startIcon={<Icon name="download" />}>{exporting ? 'Exportando…' : 'Exportar período CSV'}</Button>}
    </Stack></Stack>
    <Alert severity="info">Incluye registros SANDBOX. El cobro y su movimiento de caja representan el mismo ingreso: se cuenta solo el registro de pago. Cobros menos devoluciones no significa utilidad, saldo de caja ni neto bancario. Las comisiones y los comprobantes fiscales tienen su conciliación propia.</Alert>
    <Box component="form" onSubmit={apply} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' }, gap: 2 }}>
      <TextField type="date" label="Desde (Lima)" value={filters.from} onChange={event => setFilters({ ...filters, from: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} disabled={exporting} required />
      <TextField type="date" label="Hasta (Lima)" value={filters.until} onChange={event => setFilters({ ...filters, until: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} disabled={exporting} required />
      <TextField select label="Origen" value={filters.source} onChange={event => setFilters({ ...filters, source: event.target.value })} disabled={exporting}>{[['ALL', 'App y POS'], ['APP', 'App'], ['POS', 'POS']].map(([id, name]) => <MenuItem key={id} value={id}>{name}</MenuItem>)}</TextField>
      <TextField select label="Medio de pago" value={filters.method} onChange={event => setFilters({ ...filters, method: event.target.value })} disabled={exporting}>{Object.entries(FINANCE_METHODS).map(([id, name]) => <MenuItem key={id} value={id}>{name}</MenuItem>)}</TextField>
      <Button type="submit" variant="contained" disabled={exporting} startIcon={<Icon name="search" />} sx={{ justifySelf: 'start' }}>Aplicar período</Button>
    </Box>
    <Typography variant="body2">Filtro aplicado: {applied.from} a {applied.until} · {applied.source === 'ALL' ? 'App y POS' : applied.source} · {FINANCE_METHODS[applied.method]}. Hasta 93 días.</Typography>
    {loading && <LinearProgress aria-label="Consultando reporte financiero" />}{error && <Alert severity="error">{error}</Alert>}{exportError && <Alert severity="error">{exportError}</Alert>}
    {value && <>
      <Typography variant="body2" color="text.secondary">Reporte mostrado: {value.from} a {value.until} · {value.source === 'ALL' ? 'App y POS' : value.source} · {FINANCE_METHODS[value.method]} · generado {time(value.generatedAt)}.{loading || error ? ' Es la consulta anterior, no el resultado del filtro pendiente.' : ''} El CSV se genera con una nueva consulta consistente y puede reflejar cambios posteriores.</Typography>
      <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 2 }}><Table size="small" aria-label="Resumen completo del período"><TableHead><TableRow><TableCell>Concepto del período completo</TableCell><TableCell align="right">Importe PEN</TableCell></TableRow></TableHead><TableBody>
        {[[`Cobros registrados (${value.totals.payments})`, value.totals.grossPen], ['Devoluciones declaradas por personal', value.totals.manualRefundPen], ['Devoluciones observadas por proveedor', value.totals.providerRefundPen], [`Total devuelto (${value.totals.refunds} registros)`, value.totals.returnedPen], ['Cobros menos devoluciones registradas', value.totals.balancePen], [`Cobros con revisión actual (${value.totals.reviewedPayments}; ya incluidos arriba)`, value.totals.reviewedGrossPen]].map(([label, amount]) => <TableRow key={label}><TableCell>{label}</TableCell><TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatCurrencyPen(amount)}</TableCell></TableRow>)}
      </TableBody></Table></TableContainer>
      <Typography variant="body2" color="text.secondary">El período usa la fecha de registro del cobro y de registro/observación de la devolución, en Lima. Una devolución de un cobro anterior puede producir un saldo negativo. La condición de revisión es la actual, no una reconstrucción del estado histórico.</Typography>
      {Number(value.undatedRefundPen) > 0 && <Alert severity="warning">Hay {formatCurrencyPen(value.undatedRefundPen)} devueltos en el acumulado actual del ámbito sin detalle temporal. No se asignan ni descuentan artificialmente en este período.</Alert>}
      {(value.unregisteredOrders > 0 || value.pendingOrders > 0) && <Alert severity="info">Por fecha de pedido en este período: {value.unregisteredOrders} pedidos verificados sin registro común y {value.pendingOrders} pendientes. Sus importes no se inventan como cobros del reporte.</Alert>}
      <Typography variant="h6">Detalle por fecha, origen y medio</Typography>
      {value.rows.length === 0 ? <Typography>No hay registros financieros con estos filtros.</Typography> : <TableContainer><Table size="small" aria-label="Detalle financiero de app y POS"><TableHead><TableRow>{['Fecha (Lima)', 'Origen', 'Medio', 'Cobros / devoluciones', 'Cobrado', 'Devuelto manual', 'Devuelto proveedor', 'Cobros menos devoluciones'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{rows.map(row => <TableRow key={`${row.day}:${row.source}:${row.method}`}><TableCell sx={{ whiteSpace: 'nowrap' }}>{row.day}</TableCell><TableCell>{row.source === 'APP' ? 'App' : 'POS'}</TableCell><TableCell>{FINANCE_METHODS[row.method]}</TableCell><TableCell>{row.payments} / {row.refunds}</TableCell>{[row.grossPen, row.manualRefundPen, row.providerRefundPen, row.balancePen].map((amount, index) => <TableCell key={index} sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{formatCurrencyPen(amount)}</TableCell>)}</TableRow>)}</TableBody></Table></TableContainer>}
      <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}><Button disabled={loading || exporting || Boolean(error) || page === 0} onClick={() => setPage(number => number - 1)}>Anterior</Button><Typography>Página {page + 1} de {Math.max(1, Math.ceil(value.rows.length / 25))} · Los totales y el CSV incluyen todo el período.</Typography><Button disabled={loading || exporting || Boolean(error) || (page + 1) * 25 >= value.rows.length} onClick={() => setPage(number => number + 1)}>Siguiente</Button></Stack>
    </>}
  </Stack>;
}
