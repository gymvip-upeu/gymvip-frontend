import { isSuperAdminAccount } from '../security/permissionsService.js';
import { canAccessRoute } from '../security/routePolicies.js';

export const SUPER_ADMIN_HUB_FLAG = import.meta.env?.VITE_SUPER_ADMIN_MODULE_HUB_ENABLED ?? 'true';
export function isSuperAdminHubEnabled(user, flag = SUPER_ADMIN_HUB_FLAG, preference = true) {
  return isSuperAdminAccount(user) && canAccessRoute(user, 'modules') && String(flag).toLowerCase() === 'true' && preference !== false;
}
const spaces = [
  ['platform', 'Consola SaaS', 'Empresas afiliadas, licencias y administración global.', 'shield-check', 'platformDashboard'],
  ['requests', 'Afiliaciones B2B', 'Solicitudes, identidad fiscal y aprobación empresarial.', 'file-text', 'platformRequests'],
  ['branches', 'Empresas y sedes', 'Selecciona una empresa y gestiona su estructura.', 'monitor', 'branches'],
  ['staff', 'Personal, roles y permisos', 'Directorio autorizado y asignaciones por empresa y sede.', 'users', 'staff'],
  ['members', 'Miembros', 'Directorio, atención y fichas de la empresa seleccionada.', 'users', 'clients'],
  ['finance', 'Membresías y finanzas', 'Coberturas, renovaciones y cobros autorizados.', 'credit-card', 'memberships'],
  ['commerce', 'Comercio e inventario', 'Catálogo y disponibilidad de la sede seleccionada.', 'package', 'supplements'],
  ['training', 'Entrenamiento', 'Clases y herramientas de entrenamiento existentes.', 'check-circle', 'classes'],
  ['communications', 'Comunicaciones', 'Historial y distribución de comunicaciones autorizadas.', 'send', 'communications'],
  ['reports', 'Reportes', 'Consulta y exportación según permisos y contexto.', 'bar-chart', 'reports'],
  ['imports', 'Importación masiva', 'Validación, corrección y seguimiento de lotes.', 'file-text', 'dataImport'],
  ['infrastructure', 'Integraciones y observabilidad', 'Proveedores, salud del servicio y diagnóstico.', 'settings', 'integrations'],
  ['public', 'Perfil comercial', 'Contenido público y presentación de cada empresa.', 'globe', 'commercialProfile'],
  ['support', 'Ayuda y soporte', 'Solicitudes de soporte de la plataforma.', 'message-circle', 'support'],
];
export function superAdminHubModules(user) {
  if (!isSuperAdminAccount(user)) return [];
  return spaces.filter(([, , , , target]) => canAccessRoute(user, target)).map(([id,title,description,iconName,targetView]) => ({ id,title,description,iconName,targetView,destinationLabel:title }));
}
export function sanitizeHubPreferences(value, allowedIds) {
  const allowed=new Set(allowedIds);
  const list=(items,max)=>Array.isArray(items)?[...new Set(items.filter(id=>typeof id==='string'&&allowed.has(id)))].slice(0,max):[];
  return { enabled:value?.enabled!==false, favorites:list(value?.favorites,8), recent:list(value?.recent,6) };
}
export function readHubPreferences(userId, allowedIds) {
  if(!userId)return sanitizeHubPreferences({},allowedIds);
  try { return sanitizeHubPreferences(JSON.parse(sessionStorage.getItem('gymvip_hub:'+userId)||'{}'),allowedIds); }
  catch { return sanitizeHubPreferences({},allowedIds); }
}
export function saveHubPreferences(userId,value,allowedIds) {
  if(!userId)return;
  try { sessionStorage.setItem('gymvip_hub:'+userId,JSON.stringify(sanitizeHubPreferences(value,allowedIds))); } catch { /* Session-only navigation preferences remain optional. */ }
}
export function superAdminWorkspaceNavigation(groups,view) {
  const areas=[
    ['platformDashboard','platformRequests','platformLicenses','platformSimulator'],
    ['branches'],['staff','hr'],['clients','attendance','verification','facilities','faq','loyalty'],
    ['memberships','coverage','plans','cash'],['supplements','supplementOrders','promotions','inventory','purchasing'],
    ['classes'],['communications','reminders'],['reports','incidents'],['dataImport'],
    ['integrations','monitoring','settings','privacyRequests'],['commercialProfile','commercialChanges'],
  ];
  const allowed=new Set(areas.find(items=>items.includes(view))||[]);
  return groups.map(group=>({...group,items:group.items.filter(item=>allowed.has(item.id))})).filter(group=>group.items.length);
}
