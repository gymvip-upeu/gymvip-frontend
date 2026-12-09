import { httpClient } from './httpClient.js';
async function request(path, options, token) {
  let response;
  try { response = await httpClient(path, options, token); }
  catch (failure) {
    if (failure.name === 'AbortError') throw failure;
    throw Object.assign(new Error('No pudimos confirmar la operación. Actualiza la modalidad antes de repetirla.'), { uncertain: options.method === 'POST' });
  }
  if (!response.ok) {
    const message = response.status === 409 ? 'La cobertura o la lista cambió. Revisa el período, las plazas y la vigencia, y actualiza antes de repetir.'
      : response.status === 403 ? 'Tu cuenta no tiene permiso en esta empresa o sede.'
      : response.status === 404 || response.status === 405 ? 'Esta consulta necesita una ficha con sede y una versión compatible del servidor.'
      : response.status === 401 ? 'Tu sesión venció. Vuelve a iniciar sesión.'
      : response.status === 400 ? 'Revisa fechas, límites y confirmaciones del formulario.'
      : 'No pudimos confirmar el resultado. Actualiza antes de intentarlo otra vez.';
    throw Object.assign(new Error(message), { status: response.status, uncertain: options.method === 'POST' && response.status >= 500 });
  }
  try { return await response.json(); }
  catch { throw Object.assign(new Error('No pudimos confirmar la respuesta. Actualiza la modalidad.'), { uncertain: options.method === 'POST' }); }
}
const url = (client, scope, suffix = '', extra = {}) => `/api/v1/memberships/clients/${encodeURIComponent(client)}/access${suffix}?` + new URLSearchParams({ ...scope, ...extra });
const post = (client, scope, suffix, payload, token, signal) => request(url(client, scope, suffix), { method: 'POST', body: JSON.stringify(payload), signal }, token);
export const read = (client, scope, token, signal) => request(url(client, scope), { method: 'GET', signal }, token);
export const candidates = (client, scope, query, token, signal) => request(url(client, scope, '/family-candidates', { query }), { method: 'GET', signal }, token);
export const verifyStudent = (client, scope, payload, token, signal) => post(client, scope, '/student', payload, token, signal);
export const revokeStudent = (client, scope, id, payload, token, signal) => post(client, scope, `/student/${encodeURIComponent(id)}/revoke`, payload, token, signal);
export const assignFamily = (client, scope, period, payload, token, signal) => post(client, scope, `/periods/${encodeURIComponent(period)}/beneficiaries`, payload, token, signal);
export const revokeFamily = (client, scope, period, beneficiary, payload, token, signal) => post(client, scope, `/periods/${encodeURIComponent(period)}/beneficiaries/${encodeURIComponent(beneficiary)}/revoke`, payload, token, signal);
const corporateSuffix = period => `/periods/${encodeURIComponent(period)}/corporate`;
export const readCorporate = (client, period, scope, token, signal) => request(url(client, scope, corporateSuffix(period)), { method: 'GET', signal }, token);
export const createCorporate = (client, period, scope, payload, token, signal) => post(client, scope, corporateSuffix(period), payload, token, signal);
export const nominateCorporate = (client, period, scope, payload, token, signal) => post(client, scope, corporateSuffix(period) + '/beneficiaries', payload, token, signal);
export const revokeCorporate = (client, period, scope, beneficiary, payload, token, signal) => post(client, scope, corporateSuffix(period) + `/beneficiaries/${encodeURIComponent(beneficiary)}/revoke`, payload, token, signal);
