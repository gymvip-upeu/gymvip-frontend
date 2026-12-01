import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, LinearProgress, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { config } from '../../config/environment';
import { useAuth } from '../../contexts/AuthContext';
import { httpClient } from '../../api/httpClient';
import { hasPermission } from '../../security/permissionsService';
import { getStaffAuditHistoryApi } from '../../api/staffApi';
import { DiagnosticField, diagnosticDate } from './IntegracionesPage';

export default function ObservabilidadPage() {
  const { token, user } = useAuth();
  return <TelemetryWorkspace key={JSON.stringify([user?.id, token])} token={token} canReadAudit={hasPermission(user, 'employees.read')} />;
}

function TelemetryWorkspace({ token, canReadAudit }) {
  const [health, setHealth] = useState(null);
  const [audits, setAudits] = useState(null);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const healthRequest = httpClient('/api/v1/system/status', { signal: controller.signal }, token).then(response => {
      if (!response.ok) throw new Error('Consulta de salud fallida');
      return response.json();
    });
    const auditRequest = canReadAudit ? getStaffAuditHistoryApi(token) : Promise.resolve([]);
    Promise.allSettled([healthRequest, auditRequest]).then(([system, audit]) => {
      if (controller.signal.aborted) return;
      if (system.status === 'fulfilled') setHealth(system.value);
      if (audit.status === 'fulfilled') setAudits(Array.isArray(audit.value) ? audit.value.slice(0, 15) : []);
      setErrors({ health: system.status === 'rejected', audit: audit.status === 'rejected' });
      setLoading(false);
    });
    return () => controller.abort();
  }, [canReadAudit, token, refresh]);

  return <Stack sx={{ gap: 2.5, minWidth: 0 }}>
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 2 }}>
        <Typography variant="h6" component="h2">Salud del servicio</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1 }}>
          {config.grafanaUrl.startsWith('https://') && <Button component="a" href={config.grafanaUrl} target="_blank" rel="noopener noreferrer">Abrir Grafana</Button>}
          <Button variant="outlined" disabled={loading} onClick={() => { setLoading(true); setRefresh(value => value + 1); }}>Actualizar telemetría</Button>
        </Stack>
      </Stack>
      {errors.health && <Alert severity="error" sx={{ mb: 2 }}>No se pudo actualizar la salud. {health && 'Se muestra la última lectura disponible.'}</Alert>}
      {health && <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }, gap: 2, m: 0 }}>
        <DiagnosticField label="Backend">{health.status === 'HEALTHY' ? 'Saludable' : health.status || 'Sin registro'}</DiagnosticField>
        <DiagnosticField label="PostgreSQL">{health.database?.latencyMs != null ? health.database.latencyMs + ' ms' : 'Sin latencia registrada'}</DiagnosticField>
        <DiagnosticField label="Memoria de JVM">{health.jvm?.usedMemoryMb != null ? health.jvm.usedMemoryMb + ' / ' + health.jvm.maxMemoryMb + ' MB' : 'Sin registro'}</DiagnosticField>
        <DiagnosticField label="Lectura (Lima)">{diagnosticDate(health.timestamp)}</DiagnosticField>
        {health.jvm?.availableProcessors != null && <DiagnosticField label="Procesadores">{health.jvm.availableProcessors}</DiagnosticField>}
        {health.database?.flywayVersion != null && <DiagnosticField label="Flyway">{health.database.flywayVersion}</DiagnosticField>}
      </Box>}
    </Paper>
    {loading && <LinearProgress aria-label="Consultando telemetría" />}
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
      <Typography variant="h6" component="h2" sx={{ mb: 2 }}>Auditoría reciente</Typography>
      {errors.audit && <Alert severity="error" sx={{ mb: 2 }}>No se pudo actualizar la auditoría. {audits?.length > 0 && 'Se muestran los últimos eventos disponibles.'}</Alert>}
      {!canReadAudit && <Typography variant="body2" color="text.secondary">Tu cuenta no puede consultar la auditoría de personal.</Typography>}
      {canReadAudit && !errors.audit && audits?.length === 0 && <Typography variant="body2" color="text.secondary">No hay eventos recientes.</Typography>}
      {!!audits?.length && <TableContainer tabIndex={0} role="region" aria-label="Eventos de auditoría" sx={{ overflowX: 'auto' }}>
        <Table size="small" sx={{ minWidth: 390 }}>
          <TableHead><TableRow><TableCell>Fecha (Lima)</TableCell><TableCell>Acción</TableCell><TableCell>Entidad</TableCell></TableRow></TableHead>
          <TableBody>{audits.map((event, index) => <TableRow key={event.id || index}>
            <TableCell>{diagnosticDate(event.createdAt)}</TableCell>
            <TableCell><Chip size="small" variant="outlined" label={event.action || 'Sin registro'} /></TableCell>
            <TableCell>{event.entityType || 'Sin registro'}</TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </TableContainer>}
    </Paper>
  </Stack>;
}
