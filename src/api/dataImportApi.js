import { httpClient } from './httpClient.js';

export function importScopeQuery(scope = {}) {
  const params = new URLSearchParams();
  if (scope.organizationId) params.set('organizationId', scope.organizationId);
  if (scope.branchId) params.set('branchId', scope.branchId);
  return params.size ? `?${params}` : '';
}
async function read(response, fallback) {
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.message || fallback);
  return body;
}
function fileBody(file, decisions) {
  if (!file || !file.name.toLowerCase().endsWith('.xlsx') || file.size > 5 * 1024 * 1024) throw new Error('Selecciona un archivo .xlsx de hasta 5 MB.');
  const body = new FormData(); body.append('file', file);
  if (decisions?.length) body.append('decisions', JSON.stringify(decisions));
  return body;
}
export async function downloadDataImportTemplate(type = 'empty', token, scope = {}) {
  const response = await httpClient(`/api/v1/data-import/templates/${encodeURIComponent(type)}${importScopeQuery(scope)}`, {}, token);
  if (!response.ok) { await read(response, 'No se pudo descargar la plantilla.'); }
  return response.blob();
}
export async function previewDataImportApi(file, token, scope = {}, decisions = []) {
  return read(await httpClient(`/api/v1/data-import/preview${importScopeQuery(scope)}`, { method: 'POST', body: fileBody(file, decisions) }, token), 'No se pudo validar el archivo.');
}
export async function confirmDataImportApi(file, mode = 'CREATE_ONLY', decisions = [], token, scope = {}, previewHash, sendInvitations = false) {
  if (!previewHash) throw new Error('Valida el archivo y sus exclusiones antes de confirmar.');
  const body = fileBody(file, decisions); body.append('mode', mode); body.append('previewHash', previewHash);
  body.append('sendInvitations', String(sendInvitations));
  return read(await httpClient(`/api/v1/data-import/confirm${importScopeQuery(scope)}`, { method: 'POST', body }, token), 'No se pudo confirmar la importación.');
}
export async function getDataImportHistoryApi(token, scope = {}) {
  return read(await httpClient(`/api/v1/data-import/history${importScopeQuery(scope)}`, {}, token), 'No se pudo cargar el historial de importaciones.');
}
