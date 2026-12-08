import { hasPermission, normalizeRoleCode } from './permissionsService.js';
const readRoles = new Set(['SUPER_ADMIN', 'ADMIN_EMPRESA', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'RECEPCION', 'CAJERO', 'AUDITOR_EMPRESA']);
const writeRoles = new Set([...readRoles].filter(role => role !== 'AUDITOR_EMPRESA'));
const roles = user => (user?.roles || []).map(normalizeRoleCode).map(role => ({ ADMIN: 'ADMIN_EMPRESA', GERENTE: 'GERENTE_GENERAL', AUDITOR: 'AUDITOR_EMPRESA' }[role] || role));
export const canReadMembershipAccess = user => hasPermission(user, 'memberships.read') && roles(user).some(role => readRoles.has(role));
export const canManageFamilyAccess = user => hasPermission(user, 'memberships.create') && roles(user).some(role => writeRoles.has(role));
export const canVerifyStudentAccess = user => hasPermission(user, 'members.update') && roles(user).some(role => writeRoles.has(role));
