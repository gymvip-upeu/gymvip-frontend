import React, { useState } from 'react';
import { Alert, Box, Stack, Tab, Tabs } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { isSuperAdminAccount } from '../../../domain/policy/permissionsService.js';
import IntegracionesPage from './IntegracionesPage.jsx';
import ObservabilidadPage from './ObservabilidadPage.jsx';

export default function TechnicalCenterPage({ initialTab = 0 }) {
  const { user } = useAuth();
  const [tab, setTab] = useState(initialTab);
  if (!isSuperAdminAccount(user)) return <Alert severity="error">El diagnóstico técnico está reservado a la administración de plataforma.</Alert>;
  return <Stack sx={{ gap: 3, minWidth: 0 }}>
    <Tabs value={tab} onChange={(_, value) => setTab(value)} aria-label="Diagnóstico de plataforma" variant="scrollable" scrollButtons="auto"
      sx={{ '& .MuiTab-root': { maxWidth: { xs: '50%', sm: 'none' }, minWidth: 0, px: { xs: 1, sm: 2 }, whiteSpace: 'normal' } }}>
      <Tab id="technical-providers-tab" aria-controls="technical-providers-panel" label="Integraciones y canales" />
      <Tab id="technical-health-tab" aria-controls="technical-health-panel" label="Salud y auditoría" />
    </Tabs>
    <Box role="tabpanel" id={tab === 0 ? 'technical-providers-panel' : 'technical-health-panel'} aria-labelledby={tab === 0 ? 'technical-providers-tab' : 'technical-health-tab'}>
      {tab === 0 ? <IntegracionesPage /> : <ObservabilidadPage />}
    </Box>
  </Stack>;
}
