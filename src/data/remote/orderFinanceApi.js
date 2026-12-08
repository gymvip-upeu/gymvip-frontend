import { httpClient } from './httpClient.js';
const url = (scope, suffix, extra = {}) => '/api/v1/finance' + suffix + '?' + new URLSearchParams({ ...scope, ...extra });
async function request(path, options, token, blob = false) {
  let response;
  try { response = await httpClient(path, options, token); }
  catch (failure) { if (failure.name === 'AbortError') throw failure; throw Object.assign(new Error('No se confirmó el resultado. Consulta el estado y conserva el mismo intento.'), { uncertain: options.method === 'POST' }); }
  if (!response.ok) {
    const message = response.status === 409 ? 'El saldo, revisión, referencia o turno cambió. Actualiza y comprueba si el egreso ya existe.'
      : response.status === 400 ? 'Revisa importe, período, referencia y confirmación de entrega.'
      : response.status === 401 ? 'Tu sesión venció. Vuelve a iniciar sesión.'
      : response.status === 403 ? 'Tu cuenta no permite esta operación financiera en la empresa o sede seleccionada.'
      : response.status === 404 || response.status === 405 ? 'El registro no está disponible o el servidor necesita actualizarse.'
      : 'No se confirmó la operación. Recupera el mismo intento y comprueba el historial.';
    throw Object.assign(new Error(message), { status: response.status, uncertain: options.method === 'POST' && ![400, 409].includes(response.status) });
  }
  try { return blob ? await response.blob() : await response.json(); }
  catch { throw Object.assign(new Error('No se pudo interpretar la respuesta financiera. Consulta el estado antes de repetir.'), { uncertain: options.method === 'POST' }); }
}
export const refundDetail = (order, scope, token, signal) => request(url(scope, `/orders/${encodeURIComponent(order)}/refunds`), { method: 'GET', signal }, token);
export const refundCandidates = (order, amountPen, scope, token, signal) => request(url(scope, `/orders/${encodeURIComponent(order)}/refund-candidates`, { amountPen }), { method: 'GET', signal }, token);
export const recordRefund = (command, token) => request(url(command.scope, `/orders/${encodeURIComponent(command.orderId)}/refunds`), { method: 'POST', body: JSON.stringify({ requestId: command.requestId,
  expectedRevision: command.expectedRevision, amountPen: command.amountPen, reason: command.reason, reference: command.reference, existingMovementId: command.existingMovementId, disbursementConfirmed: command.disbursementConfirmed }) }, token);
export const report = (scope, query, token, signal) => request(url(scope, '/order-reports', query), { method: 'GET', signal }, token);
export async function exportReport(scope, query, token, signal) {
  const blob = await request(url(scope, '/order-reports/export', query), { method: 'GET', signal }, token, true);
  if (signal?.aborted) return;
  if (!blob.type.toLowerCase().includes('text/csv')) throw new Error('El servidor no entregó un archivo CSV válido.');
  const href = URL.createObjectURL(blob), link = document.createElement('a');
  try { link.href = href; link.download = `pedidos-${query.from}-${query.until}.csv`; link.click(); }
  finally { URL.revokeObjectURL(href); }
}
