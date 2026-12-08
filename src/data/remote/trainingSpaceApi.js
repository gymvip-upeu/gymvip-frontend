import { httpClient } from './httpClient.js';

async function request(path, options, token) {
  let response;
  try { response = await httpClient(path, options, token); }
  catch (failure) {
    if (failure.name === 'AbortError') throw failure;
    throw Object.assign(new Error('No pudimos confirmar la operación. Actualiza el listado antes de repetirla.'), { uncertain: options.method !== 'GET' });
  }
  if (!response.ok) {
    const message = response.status === 409 ? 'El espacio cambió o tiene clases incompatibles. Actualiza y revisa el horario, el nombre y el aforo.'
      : response.status === 403 ? 'Tu cuenta no puede gestionar espacios en esta sede.'
      : response.status === 400 ? 'Revisa el nombre y el aforo; no debe superar el aforo de la sede.'
      : response.status === 404 || response.status === 405 ? 'La consulta requiere una sede válida y una versión compatible del servidor.'
      : response.status === 401 ? 'Tu sesión venció. Vuelve a iniciar sesión.'
      : 'No pudimos confirmar el resultado. Actualiza el listado antes de repetir la operación.';
    throw Object.assign(new Error(message), { status: response.status, uncertain: options.method !== 'GET' && response.status >= 500 });
  }
  try { return await response.json(); }
  catch { throw Object.assign(new Error('No pudimos confirmar la respuesta. Actualiza el listado.'), { uncertain: options.method !== 'GET' }); }
}

const url = (scope, id = '') => '/api/v1/training/spaces' + (id ? '/' + encodeURIComponent(id) : '') + '?' + new URLSearchParams(scope);
export const list = (scope, token, signal) => request(url(scope), { method: 'GET', signal }, token);
export const create = (scope, payload, token, signal) => request(url(scope), { method: 'POST', body: JSON.stringify(payload), signal }, token);
export const update = (scope, id, payload, token, signal) => request(url(scope, id), { method: 'PUT', body: JSON.stringify(payload), signal }, token);
