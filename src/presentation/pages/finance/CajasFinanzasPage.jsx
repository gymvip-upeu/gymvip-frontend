import React, { useMemo, useState } from 'react';
import { Alert, Button, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { hasPermission, isSuperAdminAccount } from '../../../domain/policy/permissionsService.js';
import { Icon } from '../../components/common/Icons.jsx';
import FinancialBreakdownPanel from './FinancialBreakdownPanel.jsx';
import CashRegisterWorkspace from './CashRegisterWorkspace.jsx';
import OrderReconciliationPanel from './OrderReconciliationPanel.jsx';
import OrderFinancialReportPanel from './OrderFinancialReportPanel.jsx';

export default function CajasFinanzasPage({ onNavigate, scope }) {
  const { user, token } = useAuth();
  const organizationId = scope?.organizationId || (isSuperAdminAccount(user) ? '' : user?.organizationId) || '';
  const branchId = scope?.branchId || (isSuperAdminAccount(user) ? '' : user?.branchId || user?.primaryBranchId) || '';
  const context = useMemo(() => ({ organizationId, branchId }), [organizationId, branchId]);
  const [tab, setTab] = useState('cash');
  const reports = hasPermission(user, 'reports.read') && hasPermission(user, 'payments.read');
  const readPayments = hasPermission(user, 'payments.read');
  const activeTab = ['accounting', 'report'].includes(tab) && !reports || tab === 'orders' && !readPayments ? 'cash' : tab;
  const contextKey = `${token}:${organizationId}:${branchId}`;
  return <Stack component="section" sx={{ gap: 3, maxWidth: 1240, mx: 'auto', minWidth: 0 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ justifyContent: 'space-between', gap: 2 }}>
      <Typography variant="body1">Caja por turno y conciliación conservan registros separados. El saldo de efectivo no incluye cobros electrónicos ni pedidos pendientes.</Typography>
      {reports && onNavigate && <Button variant="outlined" onClick={() => onNavigate('reports')} startIcon={<Icon name="bar-chart" />}>Ver reportes</Button>}
    </Stack>
    {readPayments && <Tabs value={activeTab} onChange={(_, value) => setTab(value)} variant="scrollable" scrollButtons="auto" aria-label="Área de finanzas"><Tab value="cash" label="Caja y POS" /><Tab value="orders" label="Conciliación app y POS" />{reports && <Tab value="report" label="Reporte app y POS" />}{reports && <Tab value="accounting" label="Conciliación de membresías" />}</Tabs>}
    {activeTab === 'accounting' && reports ? <FinancialBreakdownPanel key={contextKey} scope={context} />
      : !organizationId || !branchId ? <Alert severity="info">Selecciona una empresa y sede para consultar su caja y pagos. Elegir un ámbito no concede nuevos permisos.</Alert>
        : activeTab === 'orders' && readPayments ? <OrderReconciliationPanel key={contextKey} user={user} token={token} scope={context} />
          : activeTab === 'report' && reports ? <OrderFinancialReportPanel key={contextKey} token={token} scope={context} />
          : <CashRegisterWorkspace key={contextKey} user={user} token={token} scope={context} />}
  </Stack>;
}
