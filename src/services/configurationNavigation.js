import { hasPermission, hasAnyPermission, isSuperAdminAccount, normalizeRoleCode } from '../security/permissionsService.js';

const roleCodes = user => (user?.roles || []).map(normalizeRoleCode);
const executive = user => roleCodes(user).some(role => ['SUPER_ADMIN','ADMIN_EMPRESA','ADMIN','GERENTE_GENERAL','GERENTE','GERENTE_SEDE'].includes(role));
export const canReadConfigurationRules = user => isSuperAdminAccount(user) || hasAnyPermission(user, ['communications.configure','orders.dispatch']);

export function getConfigurationEntries(user) {
  const roles=roleCodes(user);
  const auditorOnly=roles.some(role=>['AUDITOR','AUDITOR_EMPRESA'].includes(role)) && !executive(user) && !roles.includes('RECEPCION');
  return [
    hasPermission(user,'employees.read') && !auditorOnly && {id:'staff',label:'Personal y Roles',description:'Colaboradores, asignaciones y permisos de tu ámbito.',iconName:'shield-check'},
    hasPermission(user,'branches.read') && (executive(user) || roles.includes('RECEPCION')) && {id:'branches',label:'Empresas y Sedes',description:'Sedes, horarios y datos de operación.',iconName:'monitor'},
    isSuperAdminAccount(user) && {id:'integrations',label:'Integraciones y Observabilidad',description:'Proveedores, salud del servicio y diagnóstico técnico.',iconName:'send',activeViews:['monitoring']},
    hasPermission(user,'members.import') && roles.some(role=>['SUPER_ADMIN','ADMIN_EMPRESA','ADMIN','GERENTE','GERENTE_GENERAL','GERENTE_SEDE'].includes(role)) && {id:'dataImport',label:'Importación Masiva',description:'Validar archivos y consultar lotes de importación en tu ámbito autorizado.',iconName:'file-text'},
    isSuperAdminAccount(user) && {id:'privacyRequests',label:'Solicitudes de privacidad',description:'Recepción, verificación de identidad y respuesta de la plataforma.',iconName:'shield-check'},
  ].filter(Boolean);
}
export const canOpenConfiguration = user => canReadConfigurationRules(user) || getConfigurationEntries(user).length>0;
export const navigationItemMatches = (item,view) => item.id===view || item.activeViews?.includes(view)===true;

export function regroupAdministrationNavigation(groups, user, scope = {}) {
  const platform = isSuperAdminAccount(user);
  const global = platform && !scope.organizationId;
  return groups.flatMap(group=> {
    if(group.id!=='administration') {
      if (platform && ['operations','sales','communications'].includes(group.id)) return [];
      if (global && group.id==='members') return [];
      if (platform && group.id==='members') group={...group,items:group.items.filter(item=>item.id==='clients')};
      return [{...group,items:group.items.map(item=>isSuperAdminAccount(user)&&item.id==='clients'?{...item,label:'Clientes y contactos'}:item)}];
    }
    const pick=ids=>group.items.filter(item=>ids.includes(item.id));
    const settings=[...getConfigurationEntries(user),...(!global && canReadConfigurationRules(user) ? [{id:'settings',label:'Reglas y recordatorios',iconName:'settings',title:'Reglas operativas y recordatorios'}] : [])];
    const output=[
      {id:'analysis',label:'REPORTES Y CONTROL',iconName:'bar-chart',items:pick(['reports'])},
      {id:'team',label:'EQUIPO',iconName:'users',items:pick(['hr'])},
      {id:'organization',label:'ORGANIZACIÓN',iconName:'globe',items:pick(['commercialProfile','commercialChanges'])},
      {id:'platform',label:'PLATAFORMA SAAS',iconName:'shield-check',items:pick(['platformDashboard','platformRequests','platformLicenses','platformSimulator'])},
      {id:'configuration',label:'CONFIGURACIÓN',iconName:'settings',activeViews:['settings'],items:settings},
    ];
    return output.filter(section=>section.items.length>0 && (!platform || ['platform','configuration'].includes(section.id)));
  });
}
