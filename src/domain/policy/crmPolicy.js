import { hasPermission } from './permissionsService.js';
export function canReadCrm(user) {
  const roles = (user?.roles || []).map(role => String(role).toUpperCase());
  return hasPermission(user, 'members.read') && !roles.includes('SOPORTE_PLATAFORMA') && roles.some(role => ['SUPER_ADMIN', 'ADMIN', 'ADMIN_EMPRESA', 'GERENTE', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'RECEPCION', 'CAJERO', 'AUDITOR', 'AUDITOR_EMPRESA'].includes(role));
}
export function canReadCampaigns(user) {
  const roles = (user?.roles || []).map(role => String(role).toUpperCase());
  return canReadCrm(user) && hasPermission(user, 'communications.read') && roles.some(role => ['SUPER_ADMIN', 'ADMIN', 'ADMIN_EMPRESA', 'GERENTE', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'AUDITOR', 'AUDITOR_EMPRESA'].includes(role));
}
