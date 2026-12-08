import { httpClient } from './httpClient.js';
const url = (scope, suffix = '', extra = {}) => '/api/v1/inventory/quarantine' + suffix + '?' + new URLSearchParams({ ...scope, ...extra });
async function request(path, options, token) {
  let response;
  try { response = await httpClient(path, options, token); }
  catch (failure) { if (failure.name === 'AbortError') throw failure; throw Object.assign(new Error('No se confirmó el resultado. Conserva el intento de inspección y consulta su historial.'), { uncertain: options.method === 'POST' }); }
  if (!response.ok) {
    const message = response.status === 409 ? 'El lote, saldo, producto, referencia o revisión cambió. Actualiza antes de decidir otra salida.'
      : response.status === 400 ? 'Revisa unidades enteras, motivo, referencia e inspección.'
      : response.status === 401 ? 'Tu sesión venció. Vuelve a iniciar sesión.'
      : response.status === 403 ? 'Tu cuenta no permite esta operación de cuarentena en la empresa y sede seleccionadas.'
      : response.status === 404 || response.status === 405 ? 'El lote no está disponible o el servidor necesita actualizarse.'
      : 'No se confirmó la revisión. Recupera el mismo intento antes de registrar otra salida.';
    throw Object.assign(new Error(message), { status: response.status, uncertain: options.method === 'POST' && ![400, 409].includes(response.status) });
  }
  try { return await response.json(); } catch { throw Object.assign(new Error('No se pudo interpretar la revisión. Consulta el estado antes de repetirla.'), { uncertain: options.method === 'POST' }); }
}
export const list = (scope, query, token, signal) => request(url(scope, '', query), { method: 'GET', signal }, token);
export const detail = (id, scope, token, signal) => request(url(scope, `/${encodeURIComponent(id)}`), { method: 'GET', signal }, token);
export const review = (command, token) => request(url(command.scope, `/${encodeURIComponent(command.batchId)}/reviews`), { method: 'POST', body: JSON.stringify(command.payload) }, token);
