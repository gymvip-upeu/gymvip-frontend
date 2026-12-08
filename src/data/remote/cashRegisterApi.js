import { httpClient } from './httpClient.js';
const url = (scope, suffix = '') => '/api/v1/finance/cash-registers' + suffix + '?' + new URLSearchParams(scope);
async function request(path, options, token, blob = false) {
  let response;
  try { response = await httpClient(path, options, token); }
  catch (failure) {
    if (failure.name === 'AbortError') throw failure;
    throw Object.assign(new Error('No se confirmó la consulta. Conserva el intento para recuperarlo.'), { uncertain: options.method === 'POST' });
  }
  if (!response.ok) {
    const message = response.status === 409 ? 'La caja cambió, no está abierta o el saldo requiere revisión. Actualiza y revisa antes de continuar.'
      : response.status === 400 ? 'Revisa importes, revisión y motivo. El contado es obligatorio y la diferencia requiere explicación.'
      : response.status === 403 ? 'Tu cuenta o el entorno no permite operar esta caja. Los cobros reales siguen desactivados.'
      : response.status === 401 ? 'Tu sesión venció. Vuelve a iniciar sesión.'
      : response.status === 404 || response.status === 405 ? 'La caja no está disponible o el servidor necesita actualizarse.'
      : 'No se pudo confirmar la operación de caja. Recupera el mismo intento antes de repetirla.';
    throw Object.assign(new Error(message), { status: response.status, uncertain: options.method === 'POST' && ![400, 409].includes(response.status) });
  }
  try { return blob ? await response.blob() : await response.json(); }
  catch { throw Object.assign(new Error('No pudimos interpretar el resultado. Conserva el intento y recupéralo.'), { uncertain: options.method === 'POST' }); }
}
export const list = (scope, token, signal) => request(url(scope), { method: 'GET', signal }, token);
export const detail = (id, scope, token, signal) => request(url(scope, `/${encodeURIComponent(id)}`), { method: 'GET', signal }, token);
export const execute = (command, token) => {
  const suffix = command.kind === 'open' ? '/open' : `/${encodeURIComponent(command.registerId)}/` +
    (command.kind === 'movement' ? 'movements' : command.kind === 'reverse' ? `movements/${encodeURIComponent(command.movementId)}/reverse`
      : command.kind === 'assign' ? `pos-orders/${encodeURIComponent(command.orderId)}/assign` : 'close');
  return request(url(command.scope, suffix), { method: 'POST', body: JSON.stringify(command.payload) }, token);
};
export async function exportCash(id, scope, token) {
  const blob = await request(url(scope, `/${encodeURIComponent(id)}/export`), { method: 'GET' }, token, true);
  const href = URL.createObjectURL(blob), link = document.createElement('a');
  try { link.href = href; link.download = 'movimientos-caja.csv'; link.click(); }
  finally { URL.revokeObjectURL(href); }
}
