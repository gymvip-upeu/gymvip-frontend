import { hasPermission, hasAnyPermission, isSuperAdminAccount, normalizeRoleCode } from './permissionsService.js';

const roleCodes = user => (user?.roles || []).map(normalizeRoleCode);
const executive = user => roleCodes(user).some(role => ['SUPER_ADMIN','ADMIN_EMPRESA','ADMIN','GERENTE_GENERAL','GERENTE','GERENTE_SEDE'].includes(role));
export const canReadConfigurationRules = user => isSuperAdminAccount(user) || hasAnyPermission(user, ['communications.configure','orders.dispatch']);

export function getConfigurationEntries(user) {
  const roles=roleCodes(user);
  const auditorOnly=roles.some(role=>['AUDITOR','AUDITOR_EMPRESA'].includes(role)) && !executive(user) && !roles.includes('RECEPCION');
  return [
    hasPermission(user,'employees.read') && !auditorOnly && {id:'staff',label:'Personal y Roles',description:'Colaboradores, asignaciones y permisos de tu ámbito.',iconName:'shield-check'},
    hasPermission(user,'branches.read') && (executive(user) || roles.includes('RECEPCION')) && {id:'branches',label:'Empresas y Sedes',description:'Sedes, horarios y datos de operación.',iconName:'monitor'},
    isSuperAdminAccount(user) && {id:'integrations',label:'Integraciones y APIs',description:'Configuración y estado verificable de proveedores.',iconName:'send'},
    hasPermission(user,'members.import') && roles.some(role=>['SUPER_ADMIN','ADMIN_EMPRESA','ADMIN','GERENTE_GENERAL','GERENTE_SEDE'].includes(role)) && {id:'dataImport',label:'Importación Masiva',description:'Validar y cargar archivos dentro de tu empresa y sede.',iconName:'file-text'},
    isSuperAdminAccount(user) && {id:'monitoring',label:'Observabilidad',description:'Salud del servicio y diagnóstico técnico.',iconName:'bar-chart'},
    isSuperAdminAccount(user) && {id:'privacyRequests',label:'Solicitudes de privacidad',description:'Recepción, verificación de identidad y respuesta de la plataforma.',iconName:'shield-check'},
  ].filter(Boolean);
}
export const canOpenConfiguration = user => canReadConfigurationRules(user) || getConfigurationEntries(user).length>0;
export const navigationItemMatches = (item,view) => item.id===view || item.activeViews?.includes(view)===true;

export function regroupAdministrationNavigation(groups, user) {
  return groups.flatMap(group=> {
    if(group.id!=='administration') return [group];
    const pick=ids=>group.items.filter(item=>ids.includes(item.id));
    const settings=[...getConfigurationEntries(user),...(canReadConfigurationRules(user) ? [{id:'settings',label:'Reglas y recordatorios',iconName:'settings',title:'Reglas operativas y recordatorios'}] : [])];
    const output=[
      {id:'analysis',label:'REPORTES Y CONTROL',iconName:'bar-chart',items:pick(['reports'])},
      {id:'team',label:'EQUIPO',iconName:'users',items:pick(['hr'])},
      {id:'organization',label:'ORGANIZACIÓN',iconName:'globe',items:pick(['commercialProfile','commercialChanges'])},
      {id:'platform',label:'PLATAFORMA SAAS',iconName:'shield-check',items:pick(['platformDashboard','platformRequests','platformLicenses','platformSimulator'])},
      {id:'configuration',label:'CONFIGURACIÓN',iconName:'settings',activeViews:['settings'],items:settings},
    ];
    return output.filter(section=>section.items.length>0);
  });
}
