import { httpClient } from './httpClient.js';
const url = (order, scope) => `/api/v1/finance/orders/${encodeURIComponent(order)}/return-closure?` + new URLSearchParams(scope);
async function request(path, options, token) {
  let response;
  try { response = await httpClient(path, options, token); }
  catch (failure) { if (failure.name === 'AbortError') throw failure; throw Object.assign(new Error('No se confirmó el cierre. Conserva el mismo intento y consulta el historial.'), { uncertain: options.method === 'POST' }); }
  if (!response.ok) {
    const message = response.status === 409 ? 'El pago, entrega, unidades, referencia o sede cambió. Actualiza y revisa el cierre existente antes de reponer stock.'
      : response.status === 400 ? 'Comprueba la decisión, las unidades enteras, el motivo y la inspección.'
      : response.status === 401 ? 'Tu sesión venció. Vuelve a iniciar sesión.'
      : response.status === 403 ? 'Tu cuenta no puede cerrar devoluciones e inventario en este ámbito.'
      : response.status === 404 || response.status === 405 ? 'El registro no está disponible o el servidor necesita actualizarse.'
      : 'No se confirmó el cierre. Recupera el mismo intento, sin crear otra recepción.';
    throw Object.assign(new Error(message), { status: response.status, uncertain: options.method === 'POST' && ![400, 409].includes(response.status) });
  }
  try { return await response.json(); }
  catch { throw Object.assign(new Error('No se pudo interpretar el cierre. Consulta su estado antes de repetirlo.'), { uncertain: options.method === 'POST' }); }
}
export const detail = (order, scope, token, signal) => request(url(order, scope), { method: 'GET', signal }, token);
export const close = (command, token) => request(url(command.orderId, command.scope), { method: 'POST', body: JSON.stringify(command.payload) }, token);
