import { httpClient } from './httpClient.js';
const url = (scope, suffix = '') => '/api/v1/training/classes' + suffix + '?' + new URLSearchParams(scope);
async function request(path, options, token) {
  let response;
  try { response = await httpClient(path, options, token); }
  catch (failure) {
    if (failure.name === 'AbortError') throw failure;
    throw Object.assign(new Error('No pudimos consultar el resultado. Actualiza las clases antes de repetir la operación.'), { uncertain: options.method === 'POST' });
  }
  if (!response.ok) {
    const message = response.status === 409 ? 'La clase cambió o ya comenzó. Actualiza antes de continuar.'
      : response.status === 403 ? 'No tienes permiso para esta clase o sede.'
      : response.status === 401 ? 'Tu sesión venció. Vuelve a iniciar sesión.'
      : response.status === 400 ? 'Revisa el motivo y la clase seleccionada.'
      : response.status === 404 || response.status === 405 ? 'La clase no está disponible o el servidor necesita actualizarse.'
      : 'No pudimos completar la operación. Actualiza antes de repetirla.';
    throw Object.assign(new Error(message), { uncertain: options.method === 'POST' && response.status >= 500 });
  }
  try { return await response.json(); }
  catch { throw Object.assign(new Error('La respuesta no pudo confirmarse. Actualiza las clases.'), { uncertain: options.method === 'POST' }); }
}
export const list = (scope, token, signal) => request(url(scope), { method: 'GET', signal }, token);
export const roster = (id, scope, token, signal) => request(url(scope, `/${encodeURIComponent(id)}/reservations`), { method: 'GET', signal }, token);
export const cancelClass = (id, scope, payload, token, signal) => request(url(scope, `/${encodeURIComponent(id)}/cancel-class`), { method: 'POST', body: JSON.stringify(payload), signal }, token);
