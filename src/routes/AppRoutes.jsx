import { canOpenConfiguration } from '../services/configurationNavigation';
import EnterpriseBranchWorkspace from '../components/common/EnterpriseBranchWorkspace';
import OperationalRequestBoundary from '../components/common/OperationalRequestBoundary';
import FirstPasswordPage from '../pages/auth/FirstPasswordPage';
import RequiredMfaPage from '../pages/auth/RequiredMfaPage';
import DirectoryAccessPage from '../pages/auth/DirectoryAccessPage';
// ==============================================================================
// GYM VIP — Definición y Guardas de Rutas / Navegación (HTML5 History API)
// Sincronización bidireccional con URL, botón Atrás/Adelante, recarga y permisos RBAC
// ==============================================================================

import React, { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { AdminLayout } from '../templates/AdminLayout';
import HomePage from '../pages/dashboard/HomePage';
import ModulePortalPage from '../pages/dashboard/ModulePortalPage';
import LoginModal from '../components/modals/LoginModal';
import { Alert } from '../components/common/Alert';
import { SentryErrorBoundary } from '../components/common/SentryErrorBoundary';
import { addSentryBreadcrumb } from '../config/sentry';
import '../themes/jorge.css';
import '../themes/memberships.css';
import '../themes/members.css';
import '../themes/catalog.css';

import { VIEW_PATH_MAP, resolveViewFromPath } from './routeConfig';
import { resolveModuleNavigationPlan } from '../services/moduleCatalog';

// Carga diferida (code splitting) de páginas secundarias para reducir el bundle inicial
const MemberAppPage = lazy(() => import('../pages/members/MemberAppPage'));
const ClientsPage = lazy(() => import('../pages/members/ClientsPage'));
const CoveragePage = lazy(() => import('../pages/members/CoveragePage'));
const VerificationPage = lazy(() => import('../pages/attendance/VerificationPage'));
const AttendanceAgendaPage = lazy(() => import('../pages/attendance/AttendanceAgendaPage'));
const PlansPage = lazy(() => import('../pages/commercial/PlansPage'));
const SupplementsPage = lazy(() => import('../pages/commercial/SupplementsPage'));
const SupplementOrdersPage = lazy(() => import('../pages/commercial/SupplementOrdersPage'));
const PromotionsPage = lazy(() => import('../pages/commercial/PromotionsPage'));
const MembershipsPage = lazy(() => import('../pages/members/MembershipsPage'));
const SettingsPage = lazy(() => import('../pages/settings/SettingsPage'));
const ReminderConfigPage = lazy(() => import('../pages/communications/ReminderConfigPage'));
const FaqPage = lazy(() => import('../pages/communications/FaqPage'));
const FacilitiesPage = lazy(() => import('../pages/organization/FacilitiesPage'));
const CommunicationsPage = lazy(() => import('../pages/communications/CommunicationsPage'));
const ReportsPage = lazy(() => import('../pages/reports/ReportsPage'));
const IncidentsPage = lazy(() => import('../pages/reports/IncidentsPage'));
const ProfilePage = lazy(() => import('../pages/profile/ProfilePage'));
const DataImportPage = lazy(() => import('../pages/settings/DataImportPage'));
const StaffPage = lazy(() => import('../pages/administration/StaffPage'));
const EmpresasSedesPage = lazy(() => import('../pages/organization/EmpresasSedesPage'));
const TechnicalCenterPage = lazy(() => import('../pages/settings/TechnicalCenterPage'));
const PrivacyRequestsPage = lazy(() => import('../pages/settings/PrivacyRequestsPage'));
const RecursosHumanosPage = lazy(() => import('../pages/administration/RecursosHumanosPage'));
const InventarioActivosPage = lazy(() => import('../pages/inventory/InventarioActivosPage'));
const ComprasProveedoresPage = lazy(() => import('../pages/inventory/ComprasProveedoresPage'));
const CajasFinanzasPage = lazy(() => import('../pages/finance/CajasFinanzasPage'));
const ClasesEntrenamientoPage = lazy(() => import('../pages/training/ClasesEntrenamientoPage'));
const FidelizacionPage = lazy(() => import('../pages/loyalty/FidelizacionPage'));
const Error401Page = lazy(() => import('../pages/errors/Error401Page'));
const Error403Page = lazy(() => import('../pages/errors/Error403Page'));
const Error404Page = lazy(() => import('../pages/errors/Error404Page'));
const Error500Page = lazy(() => import('../pages/errors/Error500Page'));
const PlatformDashboardPage = lazy(() => import('../pages/platform/PlatformDashboardPage'));
const CompanyRequestsPage = lazy(() => import('../pages/platform/CompanyRequestsPage'));
const LicensesCommissionsPage = lazy(() => import('../pages/platform/LicensesCommissionsPage'));
const SimulatorPage = lazy(() => import('../pages/platform/SimulatorPage'));
const SupportPage = lazy(() => import('../pages/support/SupportPage'));
const CommercialChangesPage = lazy(() => import('../pages/organization/CommercialChangesPage'));
const CommercialProfilePage = lazy(() => import('../pages/organization/CommercialProfilePage'));

import { hasPermission, isPlatformSupportOnly } from '../services/permissionsService';

export function AppRoutes() {
  const { user, isAdmin, isGerente, isRecepcion } = useAuth();
  const isSuperAdmin = Boolean(user?.roles?.some((r) => String(r).toUpperCase().replace(/^ROLE_/, '') === 'SUPER_ADMIN'));
  const isExecutive = isSuperAdmin || isAdmin() || (isGerente && isGerente());
  const isHr = isExecutive || Boolean(user?.roles?.includes('RECURSOS_HUMANOS'));
  const isInventoryStaff = isExecutive || Boolean(user?.roles?.some((r) => ['INVENTARIO', 'COMPRAS'].includes(r)));
  const [selection, setSelection] = useState(null);
  const company = selection?.owner === user?.id && selection?.session === user ? selection.company : null;
  const selectCompany = (value) => {
    setSelection(value ? { owner: user?.id, session: user, company: value } : null);
    setBranchSelection(null);
  };
  const supportOnly = isPlatformSupportOnly(user);
  const canReadDiagnostics = isSuperAdmin;
  const canManageCommercialTerms = isSuperAdmin || user?.roles?.some(role => ['ADMIN_EMPRESA', 'ADMIN'].includes(String(role).toUpperCase().replace(/^ROLE_/, '')));
  const canReadStaff = hasPermission(user, 'employees.read');
  const canReadReports = hasPermission(user, 'reports.read');
  const canReadIncidents = hasPermission(user, 'incidents.read');
  const isCashStaff = isExecutive || isRecepcion() || Boolean(user?.roles?.some((r) => ['CAJERO', 'CONTADOR'].includes(r)));
  const canUseClasses = ['training.classes.roster', 'training.classes.manage', 'training.exercises.edit']
    .some((permission) => hasPermission(user, permission));
  const [reservationClassId, setReservationClassId] = useState(() => new URLSearchParams(window.location.search).get('clase'));
  const auditorOnly = (user?.roles?.includes('AUDITOR') || user?.roles?.includes('AUDITOR_EMPRESA')) && !isExecutive && !isRecepcion();
  const modulePlan = useMemo(() => resolveModuleNavigationPlan(user), [user]);
  const [branchSelection, setBranchSelection] = useState(null);
  const operationalBranch = branchSelection?.session === user ? branchSelection.branch : null;
  const updateOperationalBranch = useCallback(branch => setBranchSelection(previous =>
    previous?.session === user && previous?.branch?.id === branch?.id ? previous : branch ? { session: user, branch } : null), [user]);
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
      organizationId: user?.organizationId || '',
      organizationName: user?.organizationName || '',
      branchId: operationalBranch?.id || user?.branchId || user?.primaryBranchId || '',
      branchName: operationalBranch?.name || user?.branchName || '',
    };
  }, [isSuperAdmin, company, operationalBranch, user?.organizationId, user?.organizationName, user?.branchId, user?.branchName]);
  const portalAutoCheckedRef = useRef(null);

  const [currentView, setCurrentView] = useState(() => {
    if (typeof window !== 'undefined') {
      return resolveViewFromPath(window.location.pathname);
    }
    return 'home';
  });

  const [accessError, setAccessError] = useState(null);
  const needsBranch = ['facilities','supplements','promotions','attendance','verification','classes'].includes(currentView);
  const needsCompany = needsBranch || ['clients','coverage','memberships','reports','communications','staff','plans','commercialProfile','cash','inventory','purchasing','hr','settings','reminders','faq','incidents','loyalty','supplementOrders'].includes(currentView);
  const workspaceReady = (!isSuperAdmin || !needsCompany || Boolean(activeScope.organizationId)) && (!needsBranch || Boolean(activeScope.branchId));

  useEffect(() => {
    addSentryBreadcrumb('navigation', `Navegación a vista: ${currentView}`, { view: currentView });
  }, [currentView]);

  useEffect(() => {
    if (supportOnly && !['profile', 'support'].includes(currentView)) {
      setCurrentView('support');
      window.history.replaceState({ view: 'support' }, '', VIEW_PATH_MAP.support);
    }
    if (auditorOnly && !['reports', 'incidents', 'profile', 'support'].includes(currentView)) {
      setCurrentView('reports');
      window.history.replaceState({ view: 'reports' }, '', '/reportes');
    }
  }, [supportOnly, auditorOnly, currentView]);

  useEffect(() => {
    const deniedReminder = currentView === 'reminders' && !isExecutive;
    const deniedFaq = currentView === 'faq' && !isExecutive && !isRecepcion();
    if (user && (deniedReminder || deniedFaq)) {
      const msg = deniedReminder
        ? 'Acceso Denegado (403): La configuración de recordatorios está reservada para Gerentes y Administradores.'
        : 'Acceso Denegado (403): Respuestas frecuentes requiere rol Gerente, Administrador o Recepción.';
      setAccessError(msg);
      addSentryBreadcrumb('auth', 'Acceso denegado (403)', { view: currentView, reason: msg }, 'warning');
      setCurrentView('home');
      window.history.replaceState({ view: 'home' }, '', '/inicio');
    }
  }, [user, isExecutive, isRecepcion, currentView]);

  // Navegación programática con sincronización a la barra de direcciones del navegador
  const handleNavigate = useCallback((viewId, classId) => {
    if (supportOnly && !['profile', 'support'].includes(viewId)) return;
    if (auditorOnly && !['reports', 'incidents', 'profile', 'support'].includes(viewId)) return;
    // Guarda de permisos para rutas administrativas
    if (viewId === 'settings' && !canOpenConfiguration(user)) return;
    if (viewId === 'staff' && !canReadStaff) {
      setAccessError('Acceso Denegado (403): La gestión de personal está reservada para Gerentes y Administradores.');
      return;
    }
    if (viewId === 'dataImport' && !hasPermission(user, 'members.import')) {
      setAccessError('Acceso Denegado (403): La importación masiva y ETL está reservada exclusivamente para el Administrador de Sistemas TI.');
      return;
    }
    if (viewId === 'reminders' && !isExecutive) {
      setAccessError('Acceso Denegado (403): La configuración de recordatorios está reservada para Gerentes y Administradores.');
      return;
    }
    if ((viewId === 'branches' && !isExecutive && !isRecepcion())
      || (['integrations', 'monitoring', 'privacyRequests'].includes(viewId) && !canReadDiagnostics)) {
      setAccessError('Acceso Denegado (403): Esta vista de plataforma requiere privilegios operativos o ejecutivos.');
      return;
    }
    if (['communications', 'faq'].includes(viewId) && !isExecutive && !isRecepcion()) {
      setAccessError('Acceso Denegado (403): La sección solicitada requiere rol Gerente, Administrador o Recepción.');
      return;
    }
    if ((viewId === 'reports' && !canReadReports) || (viewId === 'incidents' && !canReadIncidents)) {
      setAccessError('Acceso Denegado (403): Tu cuenta no tiene permiso para consultar esta sección.');
      return;
    }

    if (['platformDashboard', 'platformRequests', 'platformLicenses', 'platformSimulator'].includes(viewId) && !isSuperAdmin) {
      setAccessError('Acceso Denegado (403): La Consola Global SaaS está reservada exclusivamente para SUPER_ADMIN.');
      return;
    }
    if (viewId === 'commercialProfile' && !isExecutive) {
      setAccessError('Acceso Denegado (403): El perfil comercial público requiere rol ejecutivo del gimnasio.');
      return;
    }
    setAccessError(null);
    if (viewId === 'classes') setReservationClassId(classId || null);
    const targetPath = (VIEW_PATH_MAP[viewId] || '/inicio')
      + (viewId === 'classes' && classId ? '?' + new URLSearchParams({ clase: classId }) : '');

    if (typeof window !== 'undefined' && (window.location.pathname + window.location.search) !== targetPath) {
      window.history.pushState({ view: viewId }, '', targetPath);
    }
    setCurrentView(viewId);
  }, [isExecutive, isSuperAdmin, isAdmin, isRecepcion, auditorOnly, canReadStaff, canReadReports, canReadIncidents, supportOnly, canReadDiagnostics, user]);

  // Manejo de eventos popstate (botones Atrás / Adelante del navegador)
  useEffect(() => {
    const handlePopState = () => {
      const path = (window.location.pathname || '').toLowerCase();

      // Guarda de permisos para sub-ruta de importación masiva (HU-06)
      if (path.includes('/importar') && !isAdmin()) {
        setAccessError('Acceso Denegado (403): La importación masiva de miembros está reservada exclusivamente para Administradores de Sistemas TI.');
        setCurrentView('clients');
        window.history.replaceState({ view: 'clients' }, '', '/miembros');
        return;
      }

      const nextView = resolveViewFromPath(window.location.pathname);
      if (['integrations', 'monitoring', 'privacyRequests'].includes(nextView) && !isSuperAdmin) {
        setCurrentView(nextView);
        return;
      }

      if ((nextView === 'staff' && !canReadStaff) || (nextView === 'reminders' && !isExecutive)) {
        setAccessError('Acceso Denegado (403): Requiere privilegios de Gerente o Administrador.');
        setCurrentView('home');
        window.history.replaceState({ view: 'home' }, '', '/inicio');
        return;
      }
      if (nextView === 'dataImport' && !hasPermission(user, 'members.import')) {
        setAccessError('Acceso Denegado (403): La importación masiva está reservada para Administradores de Sistemas TI.');
        setCurrentView('home');
        window.history.replaceState({ view: 'home' }, '', '/inicio');
        return;
      }
      if ((nextView === 'settings' && !canOpenConfiguration(user)) || (['communications', 'faq'].includes(nextView) && !isExecutive && !isRecepcion())) {
        setAccessError('Acceso Denegado (403): La sección requiere rol Gerente, Administrador o Recepción.');
        setCurrentView('home');
        window.history.replaceState({ view: 'home' }, '', '/inicio');
        return;
      }
      if (['platformDashboard', 'platformRequests', 'platformLicenses', 'platformSimulator'].includes(nextView) && !isSuperAdmin) {
        setAccessError('Acceso Denegado (403): La Consola Global SaaS está reservada exclusivamente para SUPER_ADMIN.');
        setCurrentView('home');
        window.history.replaceState({ view: 'home' }, '', '/inicio');
        return;
      }
      if (nextView === 'commercialProfile' && !isExecutive) {
        setAccessError('Acceso Denegado (403): El perfil comercial público requiere rol ejecutivo del gimnasio.');
        setCurrentView('home');
        window.history.replaceState({ view: 'home' }, '', '/inicio');
        return;
      }

      setAccessError(null);
      setReservationClassId(new URLSearchParams(window.location.search).get('clase'));
      setCurrentView(nextView);
    };

    // Validación en carga directa inicial para /miembros/importar
    const initialPath = (window.location.pathname || '').toLowerCase();
    if (initialPath.includes('/importar') && !isAdmin()) {
      setAccessError('Acceso Denegado (403): La importación masiva de miembros está reservada exclusivamente para Administradores de Sistemas TI.');
      window.history.replaceState({ view: 'clients' }, '', '/miembros');
    }

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isExecutive, isSuperAdmin, isAdmin, isRecepcion, canReadStaff]);

  // Al iniciar sesión desde raíz '/', dirigir al selector de módulos (o auto-entrar si hay 1)
  useEffect(() => {
    if (!user || user.roles?.includes('CLIENTE') || user.firstAccessPasswordRequired || user.directoryOnly || user.mfaEnrollmentRequired) {
      portalAutoCheckedRef.current = null;
      return;
    }
    const clean = window.location.pathname.toLowerCase().replace(/\/$/, '') || '/';
    const userSessionKey = `${user.id || user.email || 'anon'}:${modulePlan.modules.length}`;
    if (portalAutoCheckedRef.current === userSessionKey) return;
    portalAutoCheckedRef.current = userSessionKey;

    if (clean === '/' || clean === '/home') {
      if (modulePlan.autoEnter && modulePlan.singleModule?.targetView) {
        const nextView = modulePlan.singleModule.targetView;
        setCurrentView(nextView);
        window.history.replaceState({ view: nextView }, '', VIEW_PATH_MAP[nextView] || '/inicio');
      } else if (modulePlan.modules.length > 1) {
        setCurrentView('modules');
        window.history.replaceState({ view: 'modules' }, '', VIEW_PATH_MAP.modules);
      } else {
        window.history.replaceState({ view: 'home' }, '', '/inicio');
      }
    }
  }, [user, modulePlan]);

  // Si no hay sesión autenticada, presentar pantalla de acceso centrada
  if (!user) {
    return <LoginModal />;
  }

  if (user.firstAccessPasswordRequired) return <FirstPasswordPage />;
  if (user.directoryOnly) return <DirectoryAccessPage />;

  if (user.mfaEnrollmentRequired) return <RequiredMfaPage />;

  // Rutas de auto-servicio móvil para clientes
  if (user.roles?.includes('CLIENTE')) {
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
              {currentView === 'profile' ? <ProfilePage /> : currentView === 'incidents' ? <IncidentsPage /> : currentView === 'support' ? <SupportPage /> : <ReportsPage />}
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
      >
        {needsBranch && <EnterpriseBranchWorkspace key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate} onScopeChange={updateOperationalBranch} />}
        {!workspaceReady && !needsBranch && <div role="status">Selecciona una empresa en la consola para abrir su operación. <button type="button" onClick={() => handleNavigate('platformDashboard')}>Elegir empresa</button></div>}
        {workspaceReady && <SentryErrorBoundary section={`Vista ${currentView}`}>
          <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center', color: '#D4AF37' }}>Cargando sección...</div>}>
            <OperationalRequestBoundary scope={activeScope}>
            {currentView === 'modules' && (
              <ModulePortalPage
                user={user}
                modules={modulePlan.modules}
                scope={activeScope}
                onSelectModule={(mod) => handleNavigate(mod.targetView || mod.defaultView)}
              />
            )}
            {currentView === 'home' && (isSuperAdmin ? <PlatformDashboardPage company={company} onSelectCompany={(val) => { selectCompany(val); setBranchSelection(null); }} onBranchChange={updateOperationalBranch} onNavigate={handleNavigate} /> : <HomePage onNavigate={handleNavigate} />)}
            {currentView === 'clients' && <ClientsPage />}
            {currentView === 'coverage' && (isExecutive || isRecepcion()) && <CoveragePage onNavigate={handleNavigate} />}
            {currentView === 'verification' && (isExecutive || isRecepcion()) && <VerificationPage onNavigate={handleNavigate} />}
            {currentView === 'attendance' && (isExecutive || isRecepcion()) && <AttendanceAgendaPage onNavigate={handleNavigate} />}
            {currentView === 'plans' && <PlansPage key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate} />}
            {currentView === 'supplements' && (isInventoryStaff || isRecepcion() || hasPermission(user, 'supplements.stock.read')) && <SupplementsPage />}
            {currentView === 'supplementOrders' && hasPermission(user, 'orders.dispatch') && <SupplementOrdersPage />}
            {currentView === 'promotions' && <PromotionsPage />}
            {currentView === 'memberships' && (isExecutive || isRecepcion()) && <MembershipsPage onNavigate={handleNavigate} />}
            {currentView === 'reminders' && (isExecutive ? <ReminderConfigPage /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'faq' && (isExecutive || isRecepcion() ? <FaqPage /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN', 'RECEPCION']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'facilities' && (isExecutive || isRecepcion() ? <FacilitiesPage /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN', 'RECEPCION']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'branches' && (isExecutive || isRecepcion() ? <EmpresasSedesPage key={activeScope.organizationId || 'global'} scope={activeScope} onNavigate={handleNavigate} /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'hr' && (isHr ? <EnterpriseBranchWorkspace key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate}>{operationScope => <RecursosHumanosPage scope={operationScope} />}</EnterpriseBranchWorkspace> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN', 'RECURSOS_HUMANOS']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'inventory' && (isInventoryStaff ? <EnterpriseBranchWorkspace key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate}>{operationScope => <InventarioActivosPage scope={operationScope} />}</EnterpriseBranchWorkspace> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN', 'INVENTARIO']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'purchasing' && (isInventoryStaff ? <EnterpriseBranchWorkspace key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate}>{operationScope => <ComprasProveedoresPage scope={operationScope} />}</EnterpriseBranchWorkspace> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN', 'COMPRAS']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'cash' && (isCashStaff ? <EnterpriseBranchWorkspace key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate}>{operationScope => <CajasFinanzasPage scope={operationScope} onNavigate={handleNavigate} />}</EnterpriseBranchWorkspace> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN', 'CAJERO', 'RECEPCION']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'classes' && (canUseClasses ? <ClasesEntrenamientoPage key={reservationClassId ?? 'all-classes'} initialClassId={reservationClassId} scope={activeScope} /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['ADMIN', 'ENTRENADOR', 'RECEPCION']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'loyalty' && (isExecutive || isRecepcion() ? <FidelizacionPage /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['ADMIN', 'RECEPCION']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'integrations' && (isSuperAdmin ? <TechnicalCenterPage key="integrations" /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['SUPER_ADMIN']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'monitoring' && (isSuperAdmin ? <TechnicalCenterPage key="monitoring" initialTab={1} /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['SUPER_ADMIN']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'privacyRequests' && (isSuperAdmin ? <PrivacyRequestsPage /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['SUPER_ADMIN']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'communications' && (isExecutive || isRecepcion() ? <CommunicationsPage /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN', 'RECEPCION']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'staff' && (canReadStaff ? <StaffPage key={(activeScope.organizationId || 'unselected') + ':' + (activeScope.branchId || 'all')} scope={activeScope} onNavigate={handleNavigate} /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'settings' && (canOpenConfiguration(user) ? <SettingsPage initialTab="rules" onNavigate={handleNavigate} /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN', 'RECEPCION']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'profile' && <ProfilePage />}
            {currentView === 'support' && <SupportPage />}
            {currentView === 'commercialChanges' && (canManageCommercialTerms ? <CommercialChangesPage scope={activeScope} /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['SUPER_ADMIN', 'ADMIN_EMPRESA']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'reports' && (canReadReports ? <ReportsPage /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN', 'AUDITOR']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'incidents' && (canReadIncidents ? <IncidentsPage /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN', 'AUDITOR']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'dataImport' && (hasPermission(user, 'members.import') ? <DataImportPage scope={activeScope} onNavigate={handleNavigate} /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['ADMIN (Soporte TI)']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'platformDashboard' && (isSuperAdmin ? <PlatformDashboardPage company={company} onSelectCompany={(val) => { selectCompany(val); setBranchSelection(null); }} onBranchChange={updateOperationalBranch} onNavigate={handleNavigate} /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['SUPER_ADMIN']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'platformRequests' && (isSuperAdmin ? <CompanyRequestsPage /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['SUPER_ADMIN']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'platformLicenses' && (isSuperAdmin ? <LicensesCommissionsPage /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['SUPER_ADMIN']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'platformSimulator' && (isSuperAdmin ? <SimulatorPage /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['SUPER_ADMIN']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'commercialProfile' && (isExecutive ? <CommercialProfilePage key={activeScope.organizationId || 'unselected'} scope={activeScope} onNavigate={handleNavigate} /> : <Error403Page userRole={user?.roles?.[0]} requiredRoles={['ADMIN_EMPRESA', 'GERENTE']} onGoHome={() => handleNavigate('home')} />)}
            {currentView === 'notFound' && <Error404Page requestedPath={typeof window !== 'undefined' ? window.location.pathname : ''} onNavigate={handleNavigate} />}
            {currentView === 'forbidden' && <Error403Page userRole={user?.roles?.[0]} requiredRoles={['GERENTE', 'ADMIN']} onGoHome={() => handleNavigate('home')} />}
            {currentView === 'unauthorized' && <Error401Page onLoginClick={() => window.location.reload()} onGoHome={() => handleNavigate('home')} />}
            {currentView === 'serverError' && <Error500Page onRetry={() => window.location.reload()} onGoHome={() => handleNavigate('home')} />}
            </OperationalRequestBoundary>
          </Suspense>
        </SentryErrorBoundary>}
      </AdminLayout>

      {/* Aviso accesible superior derecho de Error 403 / Denegación de permisos (INC-S1-07) */}
      {accessError && (
        <Alert
          variant="forbidden"
          floating
          autoClose
          title="Acceso No Autorizado (403)"
          message={accessError}
          onClose={() => setAccessError(null)}
        />
      )}
    </>
  );
}

export default AppRoutes;
