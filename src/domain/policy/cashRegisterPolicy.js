import { hasPermission, normalizeRoleCode } from './permissionsService.js';
const canonical = role => ({ ADMIN: 'ADMIN_EMPRESA', GERENTE: 'GERENTE_GENERAL', AUDITOR: 'AUDITOR_EMPRESA' }[normalizeRoleCode(role)] || normalizeRoleCode(role));
export function cashRegisterPolicy(user) {
  const roles = (user?.roles || []).map(canonical);
  const platform = roles.includes('SUPER_ADMIN') || roles.includes('SOPORTE_PLATAFORMA');
  const write = !platform && hasPermission(user, 'payments.create') && roles.some(role => ['ADMIN_EMPRESA', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'RECEPCION', 'CAJERO'].includes(role));
  return { write, reverse: write && roles.some(role => ['ADMIN_EMPRESA', 'GERENTE_GENERAL', 'GERENTE_SEDE'].includes(role)),
    pos: write && hasPermission(user, 'orders.dispatch'), export: hasPermission(user, 'payments.read') && hasPermission(user, 'reports.export') };
}
