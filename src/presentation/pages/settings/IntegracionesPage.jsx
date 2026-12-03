import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, Divider, LinearProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { activeIntegrationChecks } from '../../../domain/policy/integrationChecks.js';
import { useAuth } from '../../contexts/AuthContext.jsx';

const providerStates = {
  NO_CONFIGURADO: ['Sin configurar', 'default'],
  CONFIGURADO: ['Configurado', 'info'],
  NO_VERIFICADO: ['Sin verificación vigente', 'default'],
  VERIFICANDO: ['Verificando', 'info'],
  APROVISIONADO: ['Aprovisionado', 'info'],
  OPERATIVO: ['Operativo', 'success'],
  DEGRADADO: ['Degradado', 'warning'],
  NO_DISPONIBLE: ['No disponible', 'error'],
  SIMULACION: ['Simulación', 'warning'],
  SANDBOX: ['Sandbox', 'warning'],
  ERROR_AUTENTICACION: ['Error de autenticación', 'error'],
  ERROR_CONFIGURACION: ['Error de configuración', 'error'],
  NO_VERIFICABLE: ['No verificable', 'default'],
};
const runtimeNames = {
  RENDER: 'Render',
  AZURE_CONTAINER_APPS: 'Azure Container Apps',
  AZURE_PILOT: 'Azure piloto',
  LOCAL: 'Local',
  LOCAL_OR_OTHER: 'Local u otro entorno',
};
const dimensionNames = {
  UP: 'Disponible',
  AVAILABLE: 'Disponible',
  VERIFIED: 'Verificada',
  VALID: 'Válida',
  AUTHENTICATED: 'Autenticado',
  REJECTED: 'Rechazada',
  INVALID: 'Inválida',
  UNKNOWN: 'Sin verificar',
  NOT_APPLICABLE: 'No aplica',
  UNVERIFIED: 'Sin verificar',
  UNAVAILABLE: 'No disponible',
  DOWN: 'No disponible',
};
const activeGroups = { database: 'database', comms: 'channels', email: 'channels', whatsapp: 'channels' };
const limaDate = new Intl.DateTimeFormat('es-PE', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'America/Lima' });

export function diagnosticDate(value) {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime()) ? limaDate.format(date) : 'Sin registro';
}

function StatusChip({ state }) {
  const [label, color] = providerStates[state] ?? providerStates.NO_VERIFICADO;
  return <Chip label={label} color={color} variant="outlined" size="small" />;
}

export function DiagnosticField({ label, children }) {
  return <Box sx={{ minWidth: 0 }}>
    <Typography component="dt" variant="caption" color="text.secondary">{label}</Typography>
    <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>{children}</Typography>
  </Box>;
}

function ProviderCard({ provider, checking, blocked, legacy, onCheck, error }) {
  const state = checking ? 'VERIFICANDO' : provider.state;
  const evidence = Array.isArray(provider.evidence) ? provider.evidence : [];
  const tracksDelivery = ['email', 'whatsapp', 'fcm'].includes(provider.id);
  return <Paper component="article" variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, minWidth: 0 }}>
    <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{provider.label}</Typography>
      <StatusChip state={state} />
    </Stack>
    <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5, m: 0 }}>
      <DiagnosticField label="Entorno">{runtimeNames[provider.environment] || provider.environment || 'Sin identificar'}</DiagnosticField>
      <DiagnosticField label="Configuración">{provider.configured === true ? 'Presente' : provider.configured === false ? 'Ausente' : 'Sin verificar'}</DiagnosticField>
      <DiagnosticField label="Disponibilidad">{dimensionNames[provider.availability] || providerStates[provider.availability]?.[0] || 'Sin verificar'}</DiagnosticField>
      <DiagnosticField label="Autenticación">{dimensionNames[provider.authentication] || providerStates[provider.authentication]?.[0] || 'Sin verificar'}</DiagnosticField>
      {tracksDelivery && <DiagnosticField label="Entrega">Sin evidencia de recepción</DiagnosticField>}
      <DiagnosticField label="Última verificación">{diagnosticDate(provider.checkedAt)}</DiagnosticField>
      <DiagnosticField label="Última verificación exitosa">{diagnosticDate(provider.lastSuccessfulAt)}</DiagnosticField>
      {provider.latencyMs != null && <DiagnosticField label="Latencia">{provider.latencyMs} ms</DiagnosticField>}
      {provider.deployedRevision && <DiagnosticField label="Revisión">{provider.deployedRevision}</DiagnosticField>}
    </Box>
    {(evidence.length > 0 || provider.recommendedAction || provider.errorCode || provider.correlationId) && <Divider sx={{ my: 2 }} />}
    {evidence.length > 0 && <>
      <Typography variant="caption" color="text.secondary">Evidencia</Typography>
      <Box component="ul" sx={{ mt: 0.5, mb: 1, pl: 2.5 }}>
        {evidence.map((item, index) => <Typography key={index} component="li" variant="body2" sx={{ overflowWrap: 'anywhere' }}>{item}</Typography>)}
      </Box>
    </>}
    {provider.errorCode && <Typography variant="body2" color="error.main" sx={{ overflowWrap: 'anywhere', mb: 1 }}>
      {provider.errorMessage || provider.errorCode}
    </Typography>}
    {provider.recommendedAction && <Typography variant="body2" sx={{ overflowWrap: 'anywhere', mb: 1 }}>{provider.recommendedAction}</Typography>}
    {provider.correlationId && <Typography display="block" variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>Correlación {provider.correlationId}</Typography>}
    {error && <Alert severity="warning" sx={{ mt: 2 }}>{error}</Alert>}
    {!legacy && provider.activeCheckSupported !== false && activeIntegrationChecks.has(provider.id) && <Button variant="outlined" sx={{ mt: 2 }} disabled={blocked}
      aria-label={'Comprobar ' + provider.label} onClick={() => onCheck(provider.id)}>{checking ? 'Comprobando…' : 'Comprobar'}</Button>}
  </Paper>;
}

export default function IntegracionesPage() {
  const { token, user } = useAuth();
  return <IntegrationsWorkspace key={JSON.stringify([user?.id, token])} token={token} />;
}

function IntegrationsWorkspace({ token }) {
  const { getIntegrationDiagnostics, checkIntegrationProvider } = useApplicationServices().integrationDiagnostics;

  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState('');
  const [error, setError] = useState('');
  const [checkError, setCheckError] = useState(null);
  const [providerFilter, setProviderFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [cooldown, setCooldown] = useState({});
  const [clock, setClock] = useState(() => Date.now());
  const request = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    getIntegrationDiagnostics(token, controller.signal)
      .then(data => { if (!controller.signal.aborted) setSnapshot(data); })
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); })
      .finally(() => {
        if (request.current === controller) {
          request.current = null;
          setLoading(false);
        }
      });
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [token]);

  const expiresAt = snapshot?.cacheExpiresAt ? Date.parse(snapshot.cacheExpiresAt) : NaN;
  useEffect(() => {
    const next = [expiresAt, ...Object.values(cooldown)].filter(value => value > clock).sort((a, b) => a - b)[0];
    if (!next) return undefined;
    const timer = window.setTimeout(() => setClock(Date.now()), Math.max(1, next - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expiresAt, cooldown, clock]);

  async function run(providerId = '') {
    if (request.current) return;
    const group = activeGroups[providerId];
    if (cooldown[group] > Date.now()) return;
    const controller = new AbortController();
    request.current = controller;
    if (providerId) {
      setChecking(providerId);
      setCheckError(null);
    } else {
      setLoading(true);
      setError('');
    }
    try {
      const data = providerId
        ? await checkIntegrationProvider(providerId, token, controller.signal)
        : await getIntegrationDiagnostics(token, controller.signal);
      if (!controller.signal.aborted) {
        setSnapshot(data);
        setClock(Date.now());
        setError('');
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        if (providerId) setCheckError({ providerId, message: failure.message });
        else setError(failure.message);
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
        setChecking('');
        if (group) setCooldown(current => ({ ...current, [group]: Date.now() + 30_000 }));
      }
    }
  }

  const expired = expiresAt <= clock;
  const catalog = (Array.isArray(snapshot?.providers) ? snapshot.providers : []).map(provider =>
    expired && provider.state === 'OPERATIVO' && activeIntegrationChecks.has(provider.id)
      ? { ...provider, state: 'NO_VERIFICADO', availability: 'UNKNOWN', authentication: 'UNKNOWN' }
      : provider
  );
  const providers = catalog.filter(item => (!providerFilter || item.id === providerFilter) && (!stateFilter || item.state === stateFilter));
  const states = [...new Set(catalog.map(item => item.state))].filter(state => providerStates[state]);
  const failureHistory = (snapshot?.history ?? []).filter(item =>
    (item.errorCode || ['DEGRADADO', 'NO_DISPONIBLE', 'ERROR_AUTENTICACION', 'ERROR_CONFIGURACION'].includes(item.state)) &&
    (!providerFilter || item.providerId === providerFilter) && (!stateFilter || item.state === stateFilter)
  );

  return <Stack sx={{ gap: 2.5, minWidth: 0 }}>
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { sm: 'flex-start' }, gap: 2, mb: 2 }}>
        <Box>
          <Typography component="h2" variant="h6">Backend activo</Typography>
          <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>Consulta los estados registrados. Las comprobaciones individuales están disponibles para los canales compatibles.</Typography>
        </Box>
        <Button variant="outlined" disabled={loading || Boolean(checking)} onClick={() => run()}>Actualizar diagnóstico</Button>
      </Stack>
      <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }, gap: 2, m: 0 }}>
        <DiagnosticField label="Plataforma">{runtimeNames[snapshot?.environment?.platform] || 'Sin identificar'}</DiagnosticField>
        <DiagnosticField label="Revisión activa">{snapshot?.environment?.revision || 'Sin registro'}</DiagnosticField>
        <DiagnosticField label="Última consulta (Lima)">{diagnosticDate(snapshot?.checkedAt)}</DiagnosticField>
        <DiagnosticField label="Vigencia de la consulta (Lima)">{diagnosticDate(snapshot?.cacheExpiresAt)}</DiagnosticField>
      </Box>
      {snapshot?.correlationId && <Typography display="block" variant="caption" color="text.secondary" sx={{ mt: 1, overflowWrap: 'anywhere' }}>Correlación {snapshot.correlationId}</Typography>}
    </Paper>

    {loading && <LinearProgress aria-label="Consultando diagnóstico" />}
    {error && <Alert severity="error" onClose={() => setError('')}>{error}</Alert>}
    {expired && <Alert severity="warning">La consulta guardada caducó. Actualiza para obtener la evidencia vigente.</Alert>}
    {snapshot?.legacy && <Alert severity="info">Este backend informa el entorno activo. El diagnóstico de proveedores y la evidencia del piloto Azure requieren el endpoint actualizado.</Alert>}
    {catalog.length > 0 && <>
      <Typography component="h2" variant="h6">Proveedores e infraestructura</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2 }}>
        <TextField select fullWidth size="small" label="Proveedor" value={providerFilter} onChange={event => setProviderFilter(event.target.value)}>
          <MenuItem value="">Todos los proveedores</MenuItem>
          {catalog.map(item => <MenuItem key={item.id} value={item.id}>{item.label}</MenuItem>)}
        </TextField>
        <TextField select fullWidth size="small" label="Estado" value={states.includes(stateFilter) ? stateFilter : ''} onChange={event => setStateFilter(event.target.value)}>
          <MenuItem value="">Todos los estados</MenuItem>
          {states.map(state => <MenuItem key={state} value={state}>{providerStates[state][0]}</MenuItem>)}
        </TextField>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
        {providers.map(provider => <ProviderCard key={provider.id} provider={provider} checking={checking === provider.id}
          blocked={loading || Boolean(checking) || cooldown[activeGroups[provider.id]] > clock} onCheck={run}
          error={checkError?.providerId === provider.id ? checkError.message : ''} />)}
      </Box>
      {!providers.length && <Typography color="text.secondary">Sin resultados para los filtros seleccionados.</Typography>}
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography component="h2" variant="h6" sx={{ mb: 1 }}>Historial de fallos</Typography>
        {!failureHistory.length && <Typography variant="body2" color="text.secondary">Sin fallos registrados para estos filtros.</Typography>}
        {failureHistory.map((event, index) => <Stack key={index} sx={{ py: 1.5, gap: 0.5, borderTop: 1, borderColor: 'divider' }}>
          <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 650 }}>{catalog.find(item => item.id === event.providerId)?.label || event.providerId}</Typography>
            <StatusChip state={event.state} />
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {[diagnosticDate(event.checkedAt), event.errorCode, event.correlationId && 'Correlación ' + event.correlationId].filter(Boolean).join(' · ')}
          </Typography>
        </Stack>)}
      </Paper>
    </>}
  </Stack>;
}
