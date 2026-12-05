import { hasPermission } from '../../domain/policy/permissionsService.js';
import { isCorporateOperator } from '../../domain/policy/enterpriseScope.js';
export function clientDirectoryPresentation({user,query='',canImport=false}) {
 const branchOnly=!isCorporateOperator(user);
 const canCreate=hasPermission(user,'members.create');
 const canEdit=hasPermission(user,'members.update');
 const canSell=hasPermission(user,'memberships.create')||hasPermission(user,'memberships.renew');
 const context=branchOnly?'Solo se muestran los miembros de tu sede asignada.':'Solo se muestran los miembros de tu empresa dentro del ámbito autorizado.';
 if(query.trim())return {canCreate,canEdit,canSell,context,title:'No hay coincidencias en este ámbito',subtitle:'Limpia la búsqueda o prueba otro nombre, código o documento. La consulta conserva los límites de tu empresa y sede.'};
 const actions=[canCreate&&'Nuevo Miembro',canImport&&'Importar Miembros'].filter(Boolean);
 return {canCreate,canEdit,canSell,context,title:branchOnly?'Esta sede aún no tiene miembros registrados':'No hay miembros registrados en este ámbito',subtitle:actions.length?`Puedes usar ${actions.join(' o ')} para incorporar miembros a este ámbito.`:'Consulta con el administrador de tu empresa si esperabas encontrar registros aquí.'};
}
