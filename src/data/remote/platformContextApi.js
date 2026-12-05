import { listLicensesApi } from './saasPlatformApi.js';
import { httpClient } from './httpClient.js';

export async function listPlatformCompanyOptions(token,signal) {
  const rows=await listLicensesApi(token,signal);
  if(!Array.isArray(rows))throw new Error('No se pudo consultar el catálogo autorizado de empresas.');
  return [...new Map(rows.filter(row=>row.organizationId&&row.organizationName).map(row=>[row.organizationId,row])).values()];
}
export async function listPlatformBranchOptions(token,organizationId,signal) {
  if(!organizationId)throw new Error('Selecciona una empresa antes de consultar sus sedes.');
  const response=await httpClient('/api/v1/platform/organizations/'+encodeURIComponent(organizationId)+'/branches',{signal},token);
  const rows=await response.json().catch(()=>null);
  if(!response.ok||!Array.isArray(rows))throw new Error('No se pudieron consultar las sedes de la empresa seleccionada.');
  return rows;
}
