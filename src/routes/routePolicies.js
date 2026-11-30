import { canOpenConfiguration } from '../services/configurationNavigation.js';
import { hasPermission, isSuperAdminAccount, isPlatformSupportOnly, normalizeRoleCode } from '../services/permissionsService.js';

export function routeAccount(user) {
  const roles = (user?.roles || []).map(normalizeRoleCode);
  const platform = isSuperAdminAccount(user);
  const executive = roles.some(role => ['SUPER_ADMIN', 'ADMIN', 'ADMIN_EMPRESA', 'GERENTE', 'GERENTE_GENERAL', 'GERENTE_SEDE'].includes(role));
  const reception = roles.some(role => ['RECEPCION', 'CAJERO'].includes(role));
  return { roles, platform, executive, reception,
    supportOnly: isPlatformSupportOnly(user),
    auditorOnly: roles.some(role => ['AUDITOR', 'AUDITOR_EMPRESA'].includes(role)) && !executive && !reception,
    member: roles.includes('CLIENTE') };
}

const read = permission => user => hasPermission(user, permission);
const executive = user => routeAccount(user).executive;
const reception = user => { const account = routeAccount(user); return account.executive || account.reception; };
const inventory = user => routeAccount(user).executive || routeAccount(user).roles.some(role => ['INVENTARIO', 'COMPRAS'].includes(role));
const platform = user => isSuperAdminAccount(user);
const open = () => true;

// One authorization policy for URL entry, history, module destinations and sidebar.
// Role restrictions intentionally retain the existing page guards; API remains authoritative.
export const ROUTE_POLICIES = {
  home: open, modules: open, profile: open, support: open,
  clients: read('members.read'), plans: read('plans.read'),
  coverage: reception, verification: reception, attendance: reception, memberships: reception,
  supplements: user => inventory(user) || routeAccount(user).reception || hasPermission(user, 'supplements.stock.read'),
  supplementOrders: read('orders.dispatch'), promotions: user => inventory(user) || hasPermission(user, 'inventory.adjust'),
  reminders: executive, faq: reception, facilities: reception, branches: reception,
  hr: user => executive(user) || routeAccount(user).roles.includes('RECURSOS_HUMANOS'),
  inventory, purchasing: inventory,
  cash: user => reception(user) || routeAccount(user).roles.includes('CONTADOR'),
  classes: user => ['training.classes.roster', 'training.classes.manage', 'training.exercises.edit'].some(permission => hasPermission(user, permission)),
  loyalty: reception, communications: reception,
  staff: read('employees.read'), reports: read('reports.read'), incidents: read('incidents.read'),
  settings: canOpenConfiguration, dataImport: read('members.import'),
  integrations: platform, monitoring: platform, privacyRequests: platform,
  platformDashboard: platform, platformRequests: platform, platformLicenses: platform, platformSimulator: platform,
  commercialProfile: executive,
  commercialChanges: user => routeAccount(user).roles.some(role => ['SUPER_ADMIN', 'ADMIN_EMPRESA', 'ADMIN'].includes(role)),
  forbidden: open, unauthorized: open, notFound: open, serverError: open,
};

export function navigationBlocked(user) {
  return !user || Boolean(user.firstAccessPasswordRequired || user.directoryOnly || user.mfaEnrollmentRequired);
}

export function canAccessRoute(user, view, pathname = '') {
  if (navigationBlocked(user)) return false;
  const account = routeAccount(user);
  if (account.member) return false; // member self-service has a separate shell
  if (account.supportOnly && !['profile', 'support'].includes(view)) return false;
  if (account.auditorOnly && !['reports', 'incidents', 'profile', 'support', 'forbidden'].includes(view)) return false;
  if (pathname.toLowerCase().replace(/\/$/, '') === '/miembros/importar' && !hasPermission(user, 'members.import')) return false;
  return ROUTE_POLICIES[view]?.(user) === true;
}

export function resolveRouteDecision(user, view, pathname = '') {
  if (navigationBlocked(user) || routeAccount(user).member) return { allowed: false, blocked: true, view };
  if (canAccessRoute(user, view, pathname)) return { allowed: true, blocked: false, view };
  const account = routeAccount(user);
  return { allowed: false, blocked: false, view: account.supportOnly ? 'support' : account.auditorOnly && canAccessRoute(user, 'reports') ? 'reports' : 'forbidden' };
}

const BRANCH_VIEWS = new Set(['facilities', 'supplements', 'promotions', 'attendance', 'verification', 'classes']);
const COMPANY_VIEWS = new Set(['clients', 'coverage', 'memberships', 'reports', 'communications', 'staff', 'plans', 'commercialProfile', 'cash', 'inventory', 'purchasing', 'hr', 'settings', 'reminders', 'faq', 'incidents', 'loyalty', 'supplementOrders', 'dataImport', 'commercialChanges']);
export function routeScope(view) {
  return { branch: BRANCH_VIEWS.has(view), company: BRANCH_VIEWS.has(view) || COMPANY_VIEWS.has(view) };
}
