import { sanitizeHubPreferences } from '../../domain/policy/hubPreferences.js';
import { useApplicationServices } from '../../presentation/contexts/ApplicationContext.jsx';
import EnterpriseBranchWorkspace from '../../presentation/components/common/EnterpriseBranchWorkspace.jsx';
import OperationalRequestBoundary from '../../presentation/guards/OperationalRequestBoundary.jsx';
import FirstPasswordPage from '../../presentation/pages/auth/FirstPasswordPage.jsx';
import RequiredMfaPage from '../../presentation/pages/auth/RequiredMfaPage.jsx';
import DirectoryAccessPage from '../../presentation/pages/auth/DirectoryAccessPage.jsx';
// ==============================================================================
// GYM VIP — Definición y Guardas de Rutas / Navegación (HTML5 History API)
// Sincronización bidireccional con URL, botón Atrás/Adelante, recarga y permisos RBAC
// ==============================================================================

import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import { useAuth } from '../../presentation/contexts/AuthContext.jsx';
import { AdminLayout } from '../../presentation/layouts/AdminLayout.jsx';
import HomePage from '../../presentation/pages/dashboard/HomePage.jsx';
import ModulePortalPage from '../../presentation/pages/dashboard/ModulePortalPage.jsx';
import LoginModal from '../../presentation/components/modals/LoginModal.jsx';
import { SentryErrorBoundary } from '../../presentation/components/common/SentryErrorBoundary.jsx';

import '../../presentation/theme/jorge.css';
import '../../presentation/theme/memberships.css';
import '../../presentation/theme/members.css';
import '../../presentation/theme/catalog.css';

import useRouteNavigation from './useRouteNavigation.js';
import { Alert as MuiAlert, Button as MuiButton, Stack, Typography } from '@mui/material';
import { Icon } from '../../presentation/components/common/Icons.jsx';
import PlatformContextSelector from '../../presentation/components/common/PlatformContextSelector.jsx';
import { isSuperAdminHubEnabled, superAdminHubModules } from '../../presentation/navigation/superAdminHub.js';
import { routeAccount, routeScope } from '../../domain/policy/routePolicies.js';
import { resolveModuleNavigationPlan } from '../../domain/model/moduleCatalog.js';

// Carga diferida (code splitting) de páginas secundarias para reducir el bundle inicial
const MemberAppPage = lazy(() => import('../../presentation/pages/members/MemberAppPage.jsx'));
const ClientsPage = lazy(() => import('../../presentation/pages/members/ClientsPage.jsx'));
const CoveragePage = lazy(() => import('../../presentation/pages/members/CoveragePage.jsx'));
const VerificationPage = lazy(() => import('../../presentation/pages/attendance/VerificationPage.jsx'));
const AttendanceAgendaPage = lazy(() => import('../../presentation/pages/attendance/AttendanceAgendaPage.jsx'));
const PlansPage = lazy(() => import('../../presentation/pages/commercial/PlansPage.jsx'));
const SupplementsPage = lazy(() => import('../../presentation/pages/commercial/SupplementsPage.jsx'));
const SupplementOrdersPage = lazy(() => import('../../presentation/pages/commercial/SupplementOrdersPage.jsx'));
const PromotionsPage = lazy(() => import('../../presentation/pages/commercial/PromotionsPage.jsx'));
const MembershipsPage = lazy(() => import('../../presentation/pages/members/MembershipsPage.jsx'));
const SettingsPage = lazy(() => import('../../presentation/pages/settings/SettingsPage.jsx'));
const ReminderConfigPage = lazy(() => import('../../presentation/pages/communications/ReminderConfigPage.jsx'));
const FaqPage = lazy(() => import('../../presentation/pages/communications/FaqPage.jsx'));
const FacilitiesPage = lazy(() => import('../../presentation/pages/organization/FacilitiesPage.jsx'));
const CommunicationsPage = lazy(() => import('../../presentation/pages/communications/CommunicationsPage.jsx'));
const ReportsPage = lazy(() => import('../../presentation/pages/reports/ReportsPage.jsx'));
const IncidentsPage = lazy(() => import('../../presentation/pages/reports/IncidentsPage.jsx'));
const ProfilePage = lazy(() => import('../../presentation/pages/profile/ProfilePage.jsx'));
const DataImportPage = lazy(() => import('../../presentation/pages/settings/DataImportPage.jsx'));
const StaffPage = lazy(() => import('../../presentation/pages/administration/StaffPage.jsx'));
const EmpresasSedesPage = lazy(() => import('../../presentation/pages/organization/EmpresasSedesPage.jsx'));
const TechnicalCenterPage = lazy(() => import('../../presentation/pages/settings/TechnicalCenterPage.jsx'));
const PrivacyRequestsPage = lazy(() => import('../../presentation/pages/settings/PrivacyRequestsPage.jsx'));
const RecursosHumanosPage = lazy(() => import('../../presentation/pages/administration/RecursosHumanosPage.jsx'));
const InventarioActivosPage = lazy(() => import('../../presentation/pages/inventory/InventarioActivosPage.jsx'));
const ComprasProveedoresPage = lazy(() => import('../../presentation/pages/inventory/ComprasProveedoresPage.jsx'));
const CajasFinanzasPage = lazy(() => import('../../presentation/pages/finance/CajasFinanzasPage.jsx'));
const ClasesEntrenamientoPage = lazy(() => import('../../presentation/pages/training/ClasesEntrenamientoPage.jsx'));
const FidelizacionPage = lazy(() => import('../../presentation/pages/loyalty/FidelizacionPage.jsx'));
const Error401Page = lazy(() => import('../../presentation/pages/errors/Error401Page.jsx'));
const Error403Page = lazy(() => import('../../presentation/pages/errors/Error403Page.jsx'));
const Error404Page = lazy(() => import('../../presentation/pages/errors/Error404Page.jsx'));
const Error500Page = lazy(() => import('../../presentation/pages/errors/Error500Page.jsx'));
const PlatformDashboardPage = lazy(() => import('../../presentation/pages/platform/PlatformDashboardPage.jsx'));
const CompanyRequestsPage = lazy(() => import('../../presentation/pages/platform/CompanyRequestsPage.jsx'));
const LicensesCommissionsPage = lazy(() => import('../../presentation/pages/platform/LicensesCommissionsPage.jsx'));
const SimulatorPage = lazy(() => import('../../presentation/pages/platform/SimulatorPage.jsx'));
const SupportPage = lazy(() => import('../../presentation/pages/support/SupportPage.jsx'));
const CommercialChangesPage = lazy(() => import('../../presentation/pages/organization/CommercialChangesPage.jsx'));
const CommercialProfilePage = lazy(() => import('../../presentation/pages/organization/CommercialProfilePage.jsx'));


export function AppRoutes() {
  const { readHubPreferences, saveHubPreferences } = useApplicationServices().uiPreferences;
  const { addSentryBreadcrumb } = useApplicationServices().telemetry;

  const { user, token } = useAuth();
  const { platform: isSuperAdmin, supportOnly, auditorOnly, member } = routeAccount(user);
  const [selection, setSelection] = useState(null);
  const company = isSuperAdmin && selection?.owner === user?.id && selection?.session === token ? selection.company : null;
  const selectCompany = (value) => {
    setSelection(value ? { owner: user?.id, session: token, company: value } : null);
    setBranchSelection(null);
  };
  const legacyPlan = useMemo(() => resolveModuleNavigationPlan(user, {organizationId: company?.organizationId}), [user, company?.organizationId]);
  const hubModules=useMemo(()=>superAdminHubModules(user),[user]);
  const hubIds=useMemo(()=>hubModules.map(item=>item.id),[hubModules]);
  const [hubState,setHubState]=useState(null);
  const storedHub=useMemo(()=>readHubPreferences(user?.id,hubIds),[user?.id,token,hubIds]);
  const hubPreferences=sanitizeHubPreferences(hubState?.owner===token?hubState.value:storedHub,hubIds);
  const hubAvailable=isSuperAdminHubEnabled(user);
  const hubEnabled=hubAvailable&&hubPreferences.enabled;
  const modulePlan=useMemo(()=>hubEnabled?{modules:hubModules,autoEnter:false,singleModule:null,entryView:'modules'}:legacyPlan,[hubEnabled,hubModules,legacyPlan]);
  const updateHub=(next)=>{setHubState({owner:token,value:next});saveHubPreferences(user?.id,next,hubIds);};
  const [branchSelection, setBranchSelection] = useState(null);
  const branchContext = [token, company?.organizationId || (isSuperAdmin ? '' : user?.organizationId), isSuperAdmin ? '' : user?.branchId || user?.primaryBranchId].join(':');
  const operationalBranch = branchSelection?.session === branchContext ? branchSelection.branch : null;
  const updateOperationalBranch = useCallback(branch => setBranchSelection(previous =>
    previous?.session === branchContext && previous?.branch?.id === branch?.id ? previous : branch ? { session: branchContext, branch } : null), [branchContext]);
  const activeScope = useMemo(() => {
    if (company?.organizationId) {
      return {
        organizationId: company.organizationId,
        organizationName: company.organizationName || 'Empresa seleccionada',
        branchId: operationalBranch?.id || '',
        branchName: operationalBranch?.name || '',
      };
    }
    if (isSuperAdmin) return {};
    return {
      organizationId: user?.organizationId || operationalBranch?.organizationId || '',
      organizationName: user?.organizationName || '',
      branchId: operationalBranch?.id || user?.branchId || user?.primaryBranchId || '',
      branchName: operationalBranch?.name || user?.branchName || '',
    };
  }, [isSuperAdmin, company, operationalBranch, user?.organizationId, user?.organizationName, user?.branchId, user?.primaryBranchId, user?.branchName]);
  const { currentView, navigate: handleNavigate, reservationClassId } = useRouteNavigation(user, modulePlan);
  const { branch: needsBranch, company: needsCompany } = routeScope(currentView);
  const inlineContext=isSuperAdmin&&['staff','branches'].includes(currentView);
  const workspaceReady = (inlineContext||!isSuperAdmin || !needsCompany || Boolean(activeScope.organizationId)) && (!needsBranch || Boolean(activeScope.branchId));
  const contextSelector=isSuperAdmin?<PlatformContextSelector scope={activeScope} onCompanyChange={selectCompany} onBranchChange={updateOperationalBranch}/>:null;
  const useLegacy=()=>{updateHub({...hubPreferences,enabled:false});handleNavigate('platformDashboard');};
  const openHubModule=(mod)=>{updateHub({...hubPreferences,recent:[mod.id,...hubPreferences.recent.filter(id=>id!==mod.id)].slice(0,6)});handleNavigate(mod.targetView||mod.defaultView);};
  useEffect(() => {
    addSentryBreadcrumb('navigation', 'Navegación a vista: ' + currentView, { view: currentView });
  }, [currentView]);

  // Si no hay sesión autenticada, presentar pantalla de acceso centrada
  if (!user) {
    return <LoginModal />;
  }

  if (user.firstAccessPasswordRequired) return <FirstPasswordPage />;
  if (user.directoryOnly) return <DirectoryAccessPage />;

  if (user.mfaEnrollmentRequired) return <RequiredMfaPage />;

  // Rutas de auto-servicio móvil para clientes
  if (member) {
    return (
      <SentryErrorBoundary section="Portal del Socio Móvil">
        <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: '#D4AF37' }}>Cargando portal...</div>}>
          <MemberAppPage />
        </Suspense>
      </SentryErrorBoundary>
    );
  }

  if (supportOnly) {
    return (
      <AdminLayout currentView={currentView === 'profile' ? 'profile' : 'support'} onNavigate={handleNavigate}>
        <Suspense fallback={<p role="status">Cargando perfil…</p>}>
          {currentView === 'profile' ? <ProfilePage /> : <SupportPage />}
        </Suspense>
      </AdminLayout>
    );
  }

  if (auditorOnly) {
    return (
      <AdminLayout currentView={currentView} onNavigate={handleNavigate}>
        <SentryErrorBoundary section="Auditoría">
          <Suspense fallback={<p>Cargando auditoría…</p>}>
            <OperationalRequestBoundary scope={activeScope}>
              {currentView === 'forbidden' ? <Error403Page onGoHome={() => handleNavigate('profile')} /> : currentView === 'profile' ? <ProfilePage /> : currentView === 'incidents' ? <IncidentsPage /> : currentView === 'support' ? <SupportPage /> : <ReportsPage scope={activeScope} onBranchChange={updateOperationalBranch} />}
            </OperationalRequestBoundary>
          </Suspense>
        </SentryErrorBoundary>
      </AdminLayout>
    );
  }

  return (
    <>
      <AdminLayout
        currentView={currentView}
        onNavigate={handleNavigate}
        scope={activeScope}
        modulesCount={modulePlan.modules.length}
        moduleHubEnabled={hubEnabled}
      >
        {hubAvailable && currentView !== 'modules' && <Stack direction="row" component="nav" aria-label="Navegación de módulos"
          sx={{ gap:1.5, alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', mb:2, minWidth:0 }}>
          {hubEnabled ? <MuiButton startIcon={<Icon name="arrow-left" size={16} />} onClick={() => handleNavigate('modules')} sx={{ minHeight:44 }}>
            Volver a módulos
          </MuiButton> : <Typography variant="body2" color="text.secondary">Navegación anterior</Typography>}
          <MuiButton variant="outlined" size="small" sx={{ minHeight:44 }} onClick={hubEnabled ? useLegacy : () => {
            updateHub({ ...hubPreferences, enabled:true });
            handleNavigate('modules');
          }}>{hubEnabled ? 'Usar navegación anterior' : 'Probar centro de espacios Beta'}</MuiButton>
        </Stack>}
        {hubEnabled&&needsCompany&&!inlineContext&&contextSelector}
        {needsBranch&&!hubEnabled && <EnterpriseBranchWorkspace key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate} onScopeChange={updateOperationalBranch} />}
        {!workspaceReady&&hubEnabled&&<MuiAlert severity="info">Selecciona una empresa y, para operaciones de sede, una sede concreta para continuar.</MuiAlert>}
        {!workspaceReady && !hubEnabled && !needsBranch && <div role="status">Selecciona una empresa en la consola para abrir su operación. <button type="button" onClick={() => handleNavigate('platformDashboard')}>Elegir empresa</button></div>}
        {workspaceReady && <SentryErrorBoundary section={`Vista ${currentView}`}>
          <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: '#D4AF37' }}>Cargando sección...</div>}>
            <OperationalRequestBoundary scope={activeScope}>
            {currentView === 'modules' && (
              <ModulePortalPage
                user={user}
                modules={modulePlan.modules}
                scope={activeScope}
                onSelectModule={hubEnabled?openHubModule:(mod) => handleNavigate(mod.targetView || mod.defaultView)}
                beta={hubEnabled}
                contextSelector={contextSelector}
                preferences={hubPreferences}
                onUseLegacy={useLegacy}
                onFavoriteToggle={id=>updateHub({...hubPreferences,favorites:hubPreferences.favorites.includes(id)?hubPreferences.favorites.filter(item=>item!==id):[...hubPreferences.favorites,id].slice(-8)})}
              />
            )}
            {currentView === 'home' && (isSuperAdmin ? <PlatformDashboardPage scope={activeScope} company={company} onSelectCompany={(val) => { selectCompany(val); setBranchSelection(null); }} onBranchChange={updateOperationalBranch} onNavigate={handleNavigate} /> : <HomePage onNavigate={handleNavigate} />)}
            {currentView === 'clients' && <ClientsPage scope={activeScope} onNavigate={handleNavigate} />}
            {currentView === 'coverage' && <CoveragePage onNavigate={handleNavigate} />}
            {currentView === 'verification' && <VerificationPage onNavigate={handleNavigate} />}
            {currentView === 'attendance' && <AttendanceAgendaPage onNavigate={handleNavigate} />}
            {currentView === 'plans' && <PlansPage key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate} />}
            {currentView === 'supplements' && <SupplementsPage scope={activeScope} onBranchChange={updateOperationalBranch} />}
            {currentView === 'supplementOrders' && <SupplementOrdersPage scope={activeScope} />}
            {currentView === 'promotions' && <PromotionsPage />}
            {currentView === 'memberships' && <MembershipsPage scope={activeScope} onNavigate={handleNavigate} />}
            {currentView === 'reminders' && <ReminderConfigPage />}
            {currentView === 'faq' && <FaqPage />}
            {currentView === 'facilities' && <FacilitiesPage />}
            {currentView === 'branches' && <EmpresasSedesPage key={token+':'+(activeScope.organizationId || 'global')+':'+(activeScope.branchId||'all')} scope={activeScope} onNavigate={handleNavigate} contextSelector={contextSelector} onOpenCompany={selectCompany} />}
            {currentView === 'hr' && <EnterpriseBranchWorkspace key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate}>{operationScope => <RecursosHumanosPage scope={operationScope} />}</EnterpriseBranchWorkspace>}
            {currentView === 'inventory' && <EnterpriseBranchWorkspace key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate}>{operationScope => <InventarioActivosPage scope={operationScope} />}</EnterpriseBranchWorkspace>}
            {currentView === 'purchasing' && <EnterpriseBranchWorkspace key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate}>{operationScope => <ComprasProveedoresPage scope={operationScope} />}</EnterpriseBranchWorkspace>}
            {currentView === 'cash' && <EnterpriseBranchWorkspace key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate}>{operationScope => <CajasFinanzasPage scope={operationScope} onNavigate={handleNavigate} />}</EnterpriseBranchWorkspace>}
            {currentView === 'classes' && <ClasesEntrenamientoPage key={reservationClassId ?? 'all-classes'} initialClassId={reservationClassId} scope={activeScope} />}
            {currentView === 'loyalty' && <FidelizacionPage scope={activeScope} onNavigate={handleNavigate} />}
            {currentView === 'integrations' && <TechnicalCenterPage key="integrations" />}
            {currentView === 'monitoring' && <TechnicalCenterPage key="monitoring" initialTab={1} />}
            {currentView === 'privacyRequests' && <PrivacyRequestsPage />}
            {currentView === 'communications' && <CommunicationsPage />}
            {currentView === 'staff' && <StaffPage key={(activeScope.organizationId || 'unselected') + ':' + (activeScope.branchId || 'all')} scope={activeScope} onNavigate={handleNavigate} contextSelector={contextSelector} />}
            {currentView === 'settings' && <SettingsPage initialTab="rules" onNavigate={handleNavigate} />}
            {currentView === 'profile' && <ProfilePage />}
            {currentView === 'support' && <SupportPage />}
            {currentView === 'commercialChanges' && <CommercialChangesPage scope={activeScope} />}
            {currentView === 'reports' && <ReportsPage scope={activeScope} onNavigate={handleNavigate} onBranchChange={updateOperationalBranch} />}
            {currentView === 'incidents' && <IncidentsPage />}
            {currentView === 'dataImport' && <DataImportPage scope={activeScope} onNavigate={handleNavigate} />}
            {currentView === 'platformDashboard' && <PlatformDashboardPage scope={activeScope} company={company} onSelectCompany={(val) => { selectCompany(val); setBranchSelection(null); }} onBranchChange={updateOperationalBranch} onNavigate={handleNavigate} />}
            {currentView === 'platformRequests' && <CompanyRequestsPage key={token} onOpenCompany={value=>{selectCompany(value);handleNavigate('branches');}} />}
            {currentView === 'platformLicenses' && <LicensesCommissionsPage />}
            {currentView === 'platformSimulator' && <SimulatorPage />}
            {currentView === 'commercialProfile' && <CommercialProfilePage key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate} />}
            {currentView === 'notFound' && <Error404Page requestedPath={typeof window !== 'undefined' ? window.location.pathname : ''} onNavigate={handleNavigate} />}
            {currentView === 'forbidden' && <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN']} onGoHome={() => handleNavigate('home')} />}
            {currentView === 'unauthorized' && <Error401Page onLoginClick={() => window.location.reload()} onGoHome={() => handleNavigate('home')} />}
            {currentView === 'serverError' && <Error500Page onRetry={() => window.location.reload()} onGoHome={() => handleNavigate('home')} />}
            </OperationalRequestBoundary>
          </Suspense>
        </SentryErrorBoundary>}
      </AdminLayout>

    </>
  );
}

export default AppRoutes;
