import { hasPermission, normalizeRoleCode } from './permissionsService.js';

const canonical = role => ({ ADMIN: 'ADMIN_EMPRESA', GERENTE: 'GERENTE_GENERAL', AUDITOR: 'AUDITOR_EMPRESA' }[normalizeRoleCode(role)] || normalizeRoleCode(role));
const writers = new Set(['SUPER_ADMIN', 'ADMIN_EMPRESA', 'GERENTE_GENERAL']);
const readers = new Set([...writers, 'GERENTE_SEDE', 'AUDITOR_EMPRESA']);

export function canReadBusinessProfile(user) {
  return hasPermission(user, 'branches.read') && (user?.roles || []).some(role => readers.has(canonical(role)));
}

export function canManageBusinessProfile(user) {
  return hasPermission(user, 'branches.manage') && (user?.roles || []).some(role => writers.has(canonical(role)));
}
