import { httpClient } from './httpClient.js';

export function importScopeQuery(scope = {}) {
  const params = new URLSearchParams();
  if (scope.scope) params.set('scope', scope.scope);
  if (scope.scope !== 'GLOBAL_MULTIEMPRESA' && scope.organizationId) params.set('organizationId', scope.organizationId);
  if (scope.scope !== 'GLOBAL_MULTIEMPRESA' && scope.scope !== 'EMPRESA' && scope.branchId) params.set('branchId', scope.branchId);
  return params.size ? `?${params}` : '';
}
async function read(response, fallback) {
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || typeof body !== 'object') throw Object.assign(new Error(fallback), { status: response.status, code: body?.code });
  return body;
}
function fileBody(file, decisions) {
  if (!file || !file.name.toLowerCase().endsWith('.xlsx') || !file.size || file.size > 5 * 1024 * 1024) throw new Error('Selecciona un archivo .xlsx de hasta 5 MB.');
  const body = new FormData(); body.append('file', file);
  if (decisions?.length) body.append('decisions', JSON.stringify(decisions));
  return body;
}
export async function getDataImportScopesApi(token, signal) {
  return read(await httpClient('/api/v1/data-import/scopes', { signal }, token), 'No se pudieron consultar tus ámbitos de importación.');
}
export async function downloadDataImportTemplate(type = 'empty', token, scope = {}, signal, dataset = '') {
  const params = new URLSearchParams(importScopeQuery(scope));
  if (dataset) params.set('dataset', dataset);
  const response = await httpClient(`/api/v1/data-import/templates/${encodeURIComponent(type)}${params.size ? `?${params}` : ''}`, { signal }, token);
  if (!response.ok) { await read(response, 'No se pudo descargar la plantilla.'); }
  return response.blob();
}
export async function previewDataImportApi(file, token, scope = {}, decisions = [], signal) {
  return read(await httpClient(`/api/v1/data-import/preview${importScopeQuery(scope)}`, { method: 'POST', body: fileBody(file, decisions), signal }, token), 'No se pudo validar el archivo. Revisa que uses una plantilla de este ámbito sin fórmulas ni macros.');
}
export async function downloadCorrectedDataImportApi(file, token, scope = {}, decisions = [], previewHash, signal) {
  if (!previewHash) throw new Error('Valida las correcciones antes de descargar el archivo.');
  const body = fileBody(file, decisions); body.append('previewHash', previewHash);
  const response = await httpClient(`/api/v1/data-import/corrected-workbook${importScopeQuery(scope)}`, { method: 'POST', body, signal }, token);
  if (!response.ok) await read(response, 'No se pudo descargar el archivo corregido. Vuelve a validar.');
  return response.blob();
}
export async function confirmDataImportApi(file, mode = 'CREATE_ONLY', decisions = [], token, scope = {}, previewHash, sendInvitations, signal) {
  if (!previewHash) throw new Error('Valida el archivo y sus exclusiones antes de confirmar.');
  const body = fileBody(file, decisions); body.append('mode', mode); body.append('previewHash', previewHash);
  if (typeof sendInvitations === 'boolean') body.append('sendInvitations', String(sendInvitations));
  return read(await httpClient(`/api/v1/data-import/confirm${importScopeQuery(scope)}`, { method: 'POST', body, signal }, token), 'No se pudo confirmar la importación. Consulta el historial y vuelve a validar antes de reintentar.');
}
export async function getDataImportHistoryApi(token, scope = {}, signal) {
  return read(await httpClient(`/api/v1/data-import/history${importScopeQuery(scope)}`, { signal }, token), 'No se pudo cargar el historial de importaciones.');
}
export async function getDataImportBatchApi(id, token, scope = {}, signal) {
  return read(await httpClient(`/api/v1/data-import/history/${encodeURIComponent(id)}${importScopeQuery(scope)}`, { signal }, token), 'No se pudo cargar el detalle del lote.');
}

function importCompanyLinkPath(batchId, companyCode) {
  return `/api/v1/data-import/batches/${encodeURIComponent(batchId)}/companies/${encodeURIComponent(companyCode)}/link`;
}

export async function readDataExport(dataset, token, scope, page, signal) {
  if (!['members', 'staff', 'inventory', 'assets', 'kardex'].includes(dataset)) throw new Error('Selecciona un conjunto de datos disponible.');
  const params = new URLSearchParams(importScopeQuery(scope));
  params.set('page', String(page));
  params.set('size', '100');
  const response = await httpClient(`/api/v1/data-export/${dataset}?${params}`, { signal }, token);
  const data = await read(response, response.status === 403 ? 'Tu rol no permite exportar estos datos en el ámbito seleccionado.' : 'No se pudo consultar la exportación para este ámbito.');
  if (!Array.isArray(data.items) || data.page !== page || data.scope !== scope.scope) {
    throw new Error('No se pudo confirmar el ámbito y la página de la exportación.');
  }
  return data;
}

export const readMemberExport = (...args) => readDataExport('members', ...args);

export async function getImportCompanyLink(batchId, companyCode, token, signal) {
  const response = await httpClient(importCompanyLinkPath(batchId, companyCode), { signal }, token);
  return read(response, 'No se pudo consultar la afiliación de esta empresa en el lote.');
}

export async function linkImportCompany(batchId, companyCode, companyRequestId, token, signal) {
  const response = await httpClient(importCompanyLinkPath(batchId, companyCode), {
    method: 'POST', body: JSON.stringify({ companyRequestId }), signal,
  }, token);
  return read(response, response.status === 409
    ? 'El lote, el RUC o el contacto ya no coinciden con la afiliación. Actualiza el estado y revisa los datos.'
    : 'No se pudo asociar la afiliación al lote.');
}
