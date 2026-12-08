import { httpClient } from './httpClient.js';

async function request(path, options, token) {
  let response;
  try { response = await httpClient(path, options, token); }
  catch (error) {
    if (error.name === 'AbortError') throw error;
    throw Object.assign(new Error(options.method === 'PUT'
      ? 'No pudimos confirmar el guardado. Actualiza la configuración antes de repetirlo.'
      : 'No pudimos consultar la configuración. Revisa tu conexión y vuelve a intentarlo.'), { uncertain: options.method === 'PUT' });
  }
  if (!response.ok) {
    const message = response.status === 409 ? 'Otra persona actualizó la configuración. Consulta la versión actual antes de guardar.'
      : response.status === 403 ? 'Tu cuenta no tiene permiso para esta configuración.'
      : response.status === 401 ? 'Tu sesión venció. Vuelve a iniciar sesión.'
      : response.status === 404 || response.status === 405 ? 'Esta configuración requiere actualizar el servidor o seleccionar una empresa válida.'
      : 'No pudimos completar la operación. Actualiza antes de intentarlo de nuevo.';
    throw Object.assign(new Error(message), { status: response.status, uncertain: options.method === 'PUT' && response.status >= 500 });
  }
  try { return await response.json(); }
  catch { throw Object.assign(new Error('No pudimos confirmar la respuesta. Actualiza la configuración.'), { uncertain: options.method === 'PUT' }); }
}

export const listTypes = (token, signal) => request('/api/v1/public/business-types', { method: 'GET', signal }, token);
export const read = (organizationId, token, signal) => request('/api/v1/organization/business-profile?' + new URLSearchParams({ organizationId }), { method: 'GET', signal }, token);
export const save = (organizationId, payload, token, signal) => request('/api/v1/organization/business-profile?' + new URLSearchParams({ organizationId }), { method: 'PUT', body: JSON.stringify(payload), signal }, token);
