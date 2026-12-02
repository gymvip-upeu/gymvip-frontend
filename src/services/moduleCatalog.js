import { canAccessRoute } from '../security/routePolicies.js';
// ==============================================================================

// GYM VIP — Catálogo de Módulos y Plan de Navegación Post-Acceso

// Define los módulos disponibles por rol/permisos y helpers de presentación.

// No importa APIs externas — sólo permissionsService para guardar la coherencia.

// ==============================================================================

import { normalizeRoleCode, resolveEffectivePermissions } from '../security/permissionsService.js';

// ---------------------------------------------------------------------------

// Helpers de presentación para ModulePortalPage

// ---------------------------------------------------------------------------

/** Etiqueta legible del rol principal del usuario. */

export function getReadableRoleLabel(user) {

  if (!user) return 'Invitado';

  const roles = user.roles ?? [];

  const primary = roles[0] ?? '';

  const code = normalizeRoleCode(primary);

  const LABELS = {

    SUPER_ADMIN: 'Super Administrador',

    SOPORTE_PLATAFORMA: 'Soporte de Plataforma',

    ADMIN_EMPRESA: 'Administrador de Empresa',

    GERENTE_GENERAL: 'Gerente General',

    AUDITOR_EMPRESA: 'Auditor',

    CONTADOR: 'Contador',

    RECURSOS_HUMANOS: 'Recursos Humanos',

    GERENTE_SEDE: 'Responsable de sede',

    RECEPCION: 'Recepción',

    CAJERO: 'Cajero',

    INVENTARIO: 'Inventario',

    COMPRAS: 'Compras',

    ENTRENADOR_JEFE: 'Entrenador Jefe',

    ENTRENADOR: 'Entrenador',

    MARKETING: 'Marketing',

    ATENCION_CLIENTE: 'Atención al Cliente',

    MANTENIMIENTO: 'Mantenimiento',

    ADMIN: 'Administrador',

    GERENTE: 'Gerente',

    AUDITOR: 'Auditor',

    CLIENTE: 'Socio',

  };

  return LABELS[code] ?? code;

}

/** Nombre de presentación del usuario (nombre completo o correo). */

export function getUserDisplayName(user) {

  if (!user) return 'Usuario';

  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();

  if (full) return full;

  if (user.name) return user.name;

  if (user.email) return user.email.split('@')[0];

  return 'Usuario';

}

// ---------------------------------------------------------------------------

// Definición canónica de módulos funcionales

// ---------------------------------------------------------------------------

/** @typedef {{ id: string, title: string, description: string, iconName: string, destinationLabel: string, permission?: string, roles?: string[] }} ModuleEntry */

/** @type {ModuleEntry[]} */

const ALL_MODULES = [

  {

    id: 'operations',

    title: 'Operaciones y Recepción',

    description: 'Gestión de socios, membresías, asistencias y atención de mostrador.',

    iconName: 'users',

    destinationLabel: 'Recepción',

    permission: 'members.read',

  },

  {

    id: 'finance',

    title: 'Finanzas y Cobranzas',

    description: 'Pagos, caja, reembolsos y estados de cuenta.',

    iconName: 'credit-card',

    destinationLabel: 'Finanzas',

    permission: 'payments.read',

  },

  {

    id: 'reports',

    title: 'Reportes y Auditoría',

    description: 'Métricas, exportaciones y trazabilidad de operaciones.',

    iconName: 'bar-chart',

    destinationLabel: 'Reportes',

    permission: 'reports.read',

  },

  {

    id: 'staff',

    title: 'Personal y RRHH',

    description: 'Administración de empleados, turnos y roles.',

    iconName: 'users',

    destinationLabel: 'Personal',

    permission: 'employees.read',

  },

  {

    id: 'training',

    title: 'Entrenamiento',

    description: 'Clases, rutinas, progreso y agenda deportiva.',

    iconName: 'activity',

    destinationLabel: 'Entrenamiento',

    permission: 'training.routines.read',

  },

  {

    id: 'catalog',

    title: 'Tienda de Suplementos',

    description: 'Catálogo, stock y pedidos de suplementos.',

    iconName: 'package',

    destinationLabel: 'Tienda',

    permission: 'supplements.stock.read',

  },

  {

    id: 'communications',

    title: 'Comunicaciones',

    description: 'WhatsApp, correos y recordatorios automatizados.',

    iconName: 'message-circle',

    destinationLabel: 'Comunicaciones',

    permission: 'communications.read',

  },

  {

    id: 'platform',

    title: 'Plataforma SaaS',

    description: 'Gestión global de empresas, sedes y licencias.',

    iconName: 'grid',

    destinationLabel: 'Plataforma',

    roles: ['SUPER_ADMIN', 'SOPORTE_PLATAFORMA'],

  },

];

// ---------------------------------------------------------------------------

// Guards internos de roles

// ---------------------------------------------------------------------------

function _isPlatformSupportOnly(user) {

  const roles = (user?.roles ?? []).map(normalizeRoleCode);

  return roles.length > 0 && roles.every((r) => r === 'SOPORTE_PLATAFORMA');

}

function _isAuditorOnly(user) {

  const roles = (user?.roles ?? []).map(normalizeRoleCode);

  return roles.length > 0 && roles.every((r) => r === 'AUDITOR' || r === 'AUDITOR_EMPRESA');

}

function _isOperationalScopeUser(user) {

  return !_isPlatformSupportOnly(user) && !_isAuditorOnly(user);

}

// ---------------------------------------------------------------------------

// Plan de navegación: módulos activos para un usuario dado

// ---------------------------------------------------------------------------

/**

 * Devuelve la lista de módulos a los que el usuario tiene acceso real.

 * @param {object|null} user

 * @returns {ModuleEntry[]}

 */

export function resolveAuthorizedModules(user, scope = {}) {

  if (!user) return [];

  const perms = new Set(resolveEffectivePermissions(user));

  const userRoles = (user.roles ?? []).map(normalizeRoleCode);

  if (_isAuditorOnly(user)) {

    return ALL_MODULES.filter((m) => m.id === 'reports' && perms.has(m.permission)).map(withDestination);

  }

  if (userRoles.includes('CLIENTE')) return [{ id: 'memberPortal', title: 'Mi portal', targetView: 'memberApp', iconName: 'user', destinationLabel: 'Mi membresía', description: 'Membresía y actividad personal.' }];

  if (userRoles.includes('SUPER_ADMIN')) return (scope.organizationId ? ALL_MODULES.filter(m => m.id === 'platform' || (m.permission && perms.has(m.permission))) : ALL_MODULES.filter(m => m.id === 'platform')).map(withDestination).filter(m => canAccessRoute(user, m.targetView));

  if (_isPlatformSupportOnly(user)) return [{ id: 'supportAccount', title: 'Soporte de plataforma', targetView: 'support', defaultView: 'support', iconName: 'message-circle', description: 'Solicitudes y respuestas de soporte.' }];

  return ALL_MODULES.filter((mod) => {

    // Acceso por lista de roles explícita

    if (mod.roles && mod.roles.length > 0) {

      return mod.roles.some((r) => userRoles.includes(r));

    }

    // Acceso por permiso efectivo

    if (mod.permission) {

      return perms.has(mod.permission);

    }

    return false;

  }).map(withDestination).filter(module => canAccessRoute(user, module.targetView));

}

function withDestination(module) {

  const targets = { operations: 'clients', finance: 'cash', reports: 'reports', staff: 'staff', training: 'classes', catalog: 'supplements', communications: 'communications', platform: 'platformDashboard' };

  return { ...module, targetView: targets[module.id] };

}

export function resolveModuleNavigationPlan(user, scope = {}) {

  const modules = resolveAuthorizedModules(user, scope);

  return { modules, autoEnter: modules.length === 1, singleModule: modules.length === 1 ? modules[0] : null };

}

export function getUserInitials(user) {

  const words = getUserDisplayName(user).trim().split(/\s+/);

  return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2)).toUpperCase();

}

// ---------------------------------------------------------------------------

// Acceso directo a ID de módulos disponibles (para pruebas)

// ---------------------------------------------------------------------------

/** IDs de módulos disponibles para el usuario. */

export function resolveAvailableModuleIds(user) {

  return resolveAuthorizedModules(user).map((m) => m.id);

}

export { _isAuditorOnly as isAuditorOnly, _isPlatformSupportOnly as isPlatformSupportOnly, _isOperationalScopeUser as isOperationalScopeUser };
