// ==============================================================================

// GYM VIP â€” CatÃ¡logo de MÃ³dulos y Plan de NavegaciÃ³n Post-Acceso

// Define los mÃ³dulos disponibles por rol/permisos y helpers de presentaciÃ³n.

// No importa APIs externas â€” sÃ³lo permissionsService para guardar la coherencia.

// ==============================================================================

import { normalizeRoleCode, resolveEffectivePermissions } from './permissionsService.js';

// ---------------------------------------------------------------------------

// Helpers de presentaciÃ³n para ModulePortalPage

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

    RECEPCION: 'RecepciÃ³n',

    CAJERO: 'Cajero',

    INVENTARIO: 'Inventario',

    COMPRAS: 'Compras',

    ENTRENADOR_JEFE: 'Entrenador Jefe',

    ENTRENADOR: 'Entrenador',

    MARKETING: 'Marketing',

    ATENCION_CLIENTE: 'AtenciÃ³n al Cliente',

    MANTENIMIENTO: 'Mantenimiento',

    ADMIN: 'Administrador',

    GERENTE: 'Gerente',

    AUDITOR: 'Auditor',

    CLIENTE: 'Socio',

  };

  return LABELS[code] ?? code;

}

/** Nombre de presentaciÃ³n del usuario (nombre completo o correo). */

export function getUserDisplayName(user) {

  if (!user) return 'Usuario';

  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();

  if (full) return full;

  if (user.name) return user.name;

  if (user.email) return user.email.split('@')[0];

  return 'Usuario';

}

// ---------------------------------------------------------------------------

// DefiniciÃ³n canÃ³nica de mÃ³dulos funcionales

// ---------------------------------------------------------------------------

/** @typedef {{ id: string, title: string, description: string, iconName: string, destinationLabel: string, permission?: string, roles?: string[] }} ModuleEntry */

/** @type {ModuleEntry[]} */

const ALL_MODULES = [

  {

    id: 'operations',

    title: 'Operaciones y RecepciÃ³n',

    description: 'GestiÃ³n de socios, membresÃ­as, asistencias y atenciÃ³n de mostrador.',

    iconName: 'users',

    destinationLabel: 'RecepciÃ³n',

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

    title: 'Reportes y AuditorÃ­a',

    description: 'MÃ©tricas, exportaciones y trazabilidad de operaciones.',

    iconName: 'bar-chart',

    destinationLabel: 'Reportes',

    permission: 'reports.read',

  },

  {

    id: 'staff',

    title: 'Personal y RRHH',

    description: 'AdministraciÃ³n de empleados, turnos y roles.',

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

    description: 'CatÃ¡logo, stock y pedidos de suplementos.',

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

    description: 'GestiÃ³n global de empresas, sedes y licencias.',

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

// Plan de navegaciÃ³n: mÃ³dulos activos para un usuario dado

// ---------------------------------------------------------------------------

/**

 * Devuelve la lista de mÃ³dulos a los que el usuario tiene acceso real.

 * @param {object|null} user

 * @returns {ModuleEntry[]}

 */

export function resolveAuthorizedModules(user) {

  if (!user) return [];

  const perms = new Set(resolveEffectivePermissions(user));

  const userRoles = (user.roles ?? []).map(normalizeRoleCode);

  if (_isAuditorOnly(user)) {

    return ALL_MODULES.filter((m) => m.id === 'reports' && perms.has(m.permission)).map(withDestination);

  }

  if (userRoles.includes('CLIENTE')) return [{ id: 'memberPortal', title: 'Mi portal', targetView: 'memberApp', iconName: 'user', destinationLabel: 'Mi membresÃ­a', description: 'MembresÃ­a y actividad personal.' }];

  if (userRoles.includes('SUPER_ADMIN')) return [withDestination(ALL_MODULES.find(m => m.id === 'platform'))];

  if (_isPlatformSupportOnly(user)) return [{ ...withDestination(ALL_MODULES.find(m => m.id === 'platform')), targetView: 'integrations' }];

  return ALL_MODULES.filter((mod) => {

    // Acceso por lista de roles explÃ­cita

    if (mod.roles && mod.roles.length > 0) {

      return mod.roles.some((r) => userRoles.includes(r));

    }

    // Acceso por permiso efectivo

    if (mod.permission) {

      return perms.has(mod.permission);

    }

    return false;

  }).map(withDestination);

}

function withDestination(module) {

  const targets = { operations: 'clients', finance: 'cash', reports: 'reports', staff: 'staff', training: 'classes', catalog: 'supplements', communications: 'communications', platform: 'platformDashboard' };

  return { ...module, targetView: targets[module.id] };

}

export function resolveModuleNavigationPlan(user) {

  const modules = resolveAuthorizedModules(user);

  return { modules, autoEnter: modules.length === 1, singleModule: modules.length === 1 ? modules[0] : null };

}

export function getUserInitials(user) {

  const words = getUserDisplayName(user).trim().split(/\s+/);

  return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2)).toUpperCase();

}

// ---------------------------------------------------------------------------

// Acceso directo a ID de mÃ³dulos disponibles (para pruebas)

// ---------------------------------------------------------------------------

/** IDs de mÃ³dulos disponibles para el usuario. */

export function resolveAvailableModuleIds(user) {

  return resolveAuthorizedModules(user).map((m) => m.id);

}

export { _isAuditorOnly as isAuditorOnly, _isPlatformSupportOnly as isPlatformSupportOnly, _isOperationalScopeUser as isOperationalScopeUser };
