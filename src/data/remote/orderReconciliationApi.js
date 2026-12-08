import { httpClient } from './httpClient.js';
const url = (scope, suffix = '', extra = {}) => '/api/v1/finance/order-reconciliation' + suffix + '?' + new URLSearchParams({ ...scope, ...extra });
async function request(path, options, token) {
  let response;
  try { response = await httpClient(path, options, token); }
  catch (failure) {
    if (failure.name === 'AbortError') throw failure;
    throw Object.assign(new Error('No se confirmó el resultado. Conserva el intento de conciliación para recuperarlo.'), { uncertain: options.method === 'POST' });
  }
  if (!response.ok) {
    const message = response.status === 409 ? 'El pago o movimiento cambió, ya está vinculado o su referencia no coincide. Actualiza antes de continuar.'
      : response.status === 400 ? 'Revisa fechas, filtros, movimiento y motivo.'
      : response.status === 401 ? 'Tu sesión venció. Vuelve a iniciar sesión.'
      : response.status === 403 ? 'Tu cuenta no permite esta operación en la empresa o sede seleccionada.'
      : response.status === 404 || response.status === 405 ? 'El pedido no está disponible o el servidor necesita actualizarse.'
      : 'No se confirmó la conciliación. Recupera el mismo intento antes de repetirlo.';
    throw Object.assign(new Error(message), { status: response.status, uncertain: options.method === 'POST' && ![400, 409].includes(response.status) });
  }
  try { return await response.json(); }
  catch { throw Object.assign(new Error('No se pudo interpretar la conciliación. Actualiza el estado.'), { uncertain: options.method === 'POST' }); }
}
export const list = (scope, query, token, signal) => request(url(scope, '', query), { method: 'GET', signal }, token);
export const detail = (order, scope, token, signal) => request(url(scope, `/${encodeURIComponent(order)}`), { method: 'GET', signal }, token);
export const candidates = (order, scope, token, signal) => request(url(scope, `/${encodeURIComponent(order)}/manual-candidates`), { method: 'GET', signal }, token);
export const link = (command, token) => request(url(command.scope, `/${encodeURIComponent(command.orderId)}/link-manual`), { method: 'POST', body: JSON.stringify({ requestId: command.requestId, movementId: command.movementId, expectedRevision: command.expectedRevision, reason: command.reason }) }, token);
