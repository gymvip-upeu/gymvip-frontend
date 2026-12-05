import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useEffect, useState, useCallback } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import CompanyWorkspace from './CompanyWorkspace.jsx';
import NewCompanyDialog from './NewCompanyDialog.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';


function formatPen(value) {
  const num = Number(value || 0);
  return `S/ ${num.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function PlatformDashboardPage({ onNavigate, company, onSelectCompany, onBranchChange, scope={} }) {
  const { getPlatformMetricsApi, listLicensesApi, exportOrganizationPortableApi } = useApplicationServices().saasPlatform;

  const { token } = useAuth();
  const [metrics, setMetrics] = useState(null);
  const [licenses, setLicenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exportNotice, setExportNotice] = useState('');
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [m, l] = await Promise.all([
        getPlatformMetricsApi(token),
        listLicensesApi(token),
      ]);
      setMetrics(m);
      setLicenses(Array.isArray(l) ? l : []);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar las métricas globales SaaS.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExportPortable = async (orgId, orgName) => {
    setExportNotice('');
    try {
      const payload = await exportOrganizationPortableApi(token, orgId);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gymvip-portabilidad-${orgId.slice(0, 8)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportNotice(`Exportación histórica portable generada para "${orgName}" (${payload.commissionLedgerCount || 0} movimientos).`);
    } catch (err) {
      setError(err.message || 'No se pudo exportar el resumen portable.');
    }
  };

  if (company) return <CompanyWorkspace key={company.organizationId} token={token} company={company} initialBranchId={scope.branchId||''} onExit={() => onSelectCompany(null)} onBranchChange={onBranchChange} />;

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 } }}>
      <Stack direction={{ xs: 'column', lg: 'row' }} sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 3, mb: 3 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Chip label="EXCLUSIVO SUPER_ADMIN · OPERADOR SAAS" color="primary" size="small" sx={{ mb: 1 }} />
          <Typography variant="h4">Consola Global SaaS GYM VIP 2.0</Typography>
          <Typography variant="body2" color="text.secondary">
            Supervisión multiempresa diferenciada: ingresos propios de plataforma frente al volumen operado por gimnasios afiliados.
          </Typography>
        </Box>
        <Stack role="group" aria-label="Acciones de la consola" direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, flexWrap: 'wrap', flexShrink: 0, maxWidth: '100%', width: { xs: '100%', sm: 'auto' }, '& .MuiButton-root': { minHeight: 40, whiteSpace: 'nowrap', px: 2 } }}>
          <Button variant="outlined" startIcon={<Icon name="plus" />} onClick={()=>setCreating(true)}>Nueva empresa</Button>
          <Button variant="outlined" startIcon={<Icon name="file-text" />} onClick={() => onNavigate?.('platformRequests')}>Solicitudes B2B</Button>
          <Button variant="outlined" startIcon={<Icon name="bar-chart" />} onClick={() => onNavigate?.('platformSimulator')}>Simulador Financiero</Button>
          <Button variant="contained" startIcon={<Icon name="refresh" />} onClick={loadData} disabled={loading}>Actualizar</Button>
        </Stack>
      </Stack>

      {loading && <LinearProgress sx={{ mb: 2 }} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {exportNotice && <Alert severity="success" sx={{ mb: 2 }}>{exportNotice}</Alert>}
      {creating&&<NewCompanyDialog key={token} onClose={()=>setCreating(false)} onCreated={result=>{
        setCreating(false);setExportNotice('Empresa creada, pendiente de activación del contacto. '+(result.emailStatus==='FAILED'?'No se pudo enviar la invitación. Revisa el canal.':'Consulta el estado de su invitación en Afiliaciones B2B.'));loadData();
      }}/>}

      {metrics && (
        <>
          <Alert severity="info" sx={{ mb: 3 }}>
            {metrics.revenueSeparationNotice}
          </Alert>

          {metrics.historicalUnverifiedCommissionCount > 0 && <Alert severity="warning" sx={{ mb: 2 }}>{metrics.historicalUnverifiedCommissionCount} registros históricos requieren verificar su fuente antes de cobrarse.</Alert>}
          <Grid container spacing={2.5} mb={3}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card>
                <CardContent>
                  <Typography variant="caption" color="primary.light">INGRESO SAAS MENSUAL (MRR)</Typography>
                  <Typography variant="h5" sx={{ mt: 1 }}>{formatPen(metrics.platformMrrPen)}</Typography>
                  <Typography variant="body2" color="text.secondary">Suscripciones activas B2B</Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card>
                <CardContent>
                  <Typography variant="caption" color="primary.light">COMISIONES CALCULADAS (NETAS)</Typography>
                  <Typography variant="h5" sx={{ mt: 1 }}>{formatPen(metrics.platformCommissionsPen)}</Typography>
                  <Typography variant="body2" color="text.secondary">Cobrado con comprobante: {metrics.platformCollectedCommissionsPen == null ? 'Pendiente' : formatPen(metrics.platformCollectedCommissionsPen)}</Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card>
                <CardContent>
                  <Typography variant="caption" color="info.main">VOLUMEN DIGITAL GIMNASIOS</Typography>
                  <Typography variant="h5" sx={{ mt: 1 }}>{formatPen(metrics.gymsDigitalGrossVolumePen)}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Neto gimnasios: {formatPen(metrics.gymsDigitalNetVolumePen)}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card>
                <CardContent>
                  <Typography variant="caption" color="text.secondary">RED ACTIVA & ONBOARDING</Typography>
                  <Typography variant="h5" sx={{ mt: 1 }}>
                    {metrics.totalLicensedOrganizations} empresas · {metrics.totalActiveBranches} sedes
                  </Typography>
                  <Typography variant="body2" color="warning.main">
                    {metrics.pendingCompanyRequests} solicitudes pendientes
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          <Card>
            <CardContent>
              <Stack direction={{ xs: 'column', md: 'row' }} sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' }, gap: 2, mb: 2 }}>
                <Box>
                  <Typography variant="h6">Empresas Licenciadas y Portabilidad</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Incluso ante suspensión comercial, la exportación histórica de la empresa permanece habilitada.
                  </Typography>
                </Box>
                <Button size="small" onClick={() => onNavigate?.('platformLicenses')}>Gestionar licencias y comisiones</Button>
              </Stack>
              <Divider sx={{ mb: 2 }} />
              <TableContainer>
              <Table size="small" aria-label="Empresas licenciadas y portabilidad" sx={{ minWidth: 840 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Empresa</TableCell>
                    <TableCell>RUC</TableCell>
                    <TableCell>Plan</TableCell>
                    <TableCell>Estado</TableCell>
                    <TableCell>Límites</TableCell>
                    <TableCell>Vencimiento</TableCell>
                    <TableCell align="right">Portabilidad</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {licenses.map((lic) => (
                    <TableRow key={lic.id}>
                      <TableCell>{lic.organizationName}</TableCell>
                      <TableCell>{lic.taxId || '—'}</TableCell>
                      <TableCell><Chip label={lic.planCode} size="small" variant="outlined" /></TableCell>
                      <TableCell>
                        <Chip
                          label={lic.status}
                          size="small"
                          color={lic.status === 'ACTIVA' ? 'success' : lic.status === 'TRIAL' ? 'info' : 'warning'}
                        />
                      </TableCell>
                      <TableCell>{lic.maxBranches} sedes / {lic.maxUsers} usuarios</TableCell>
                      <TableCell>{lic.expiresAt}</TableCell>
                      <TableCell align="right">
                        <Stack direction="row" sx={{ gap: 1.5, justifyContent: 'flex-end', '& .MuiButton-root': { minHeight: 40, whiteSpace: 'nowrap' } }}>
                        {onSelectCompany && <Button size="small" variant="outlined" startIcon={<Icon name="chevron-right" />} aria-label={`Abrir empresa: ${lic.organizationName}`} onClick={() => onSelectCompany(lic)}>Abrir</Button>}
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<Icon name="download" />}
                          aria-label={`Exportar datos de ${lic.organizationName} en JSON`}
                          onClick={() => handleExportPortable(lic.organizationId, lic.organizationName)}
                        >
                          Exportar
                        </Button>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!licenses.length && (
                    <TableRow>
                      <TableCell colSpan={7} align="center">No hay licencias registradas aún.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
}
