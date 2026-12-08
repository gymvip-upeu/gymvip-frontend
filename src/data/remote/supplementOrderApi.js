// ==============================================================================
// GYM VIP — API de Gestión Administrativa de Pedidos de Suplementos y Retiro
// ==============================================================================

import { httpClient } from './httpClient.js';

export async function createPosOrderApi(payload, scope, token = null) {
  if (!scope?.branchId) throw Object.assign(new Error('Selecciona una sede para registrar la venta.'), { status: 400 });
  const query = new URLSearchParams({ ...(scope.organizationId ? { organizationId: scope.organizationId } : {}), branchId: scope.branchId });
  const response = await httpClient(`/api/v1/admin/orders/pos?${query}`, { method: 'POST', body: JSON.stringify(payload) }, token);
  const result = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(new Error(result?.message || 'No se pudo registrar la venta de mostrador.'), { status: response.status });
  if (typeof result?.id !== 'string' || !result.id || result.clientId !== payload.clientId || !Array.isArray(result.items) ||
      result.paymentMethod !== 'EFECTIVO_MOSTRADOR' || result.paymentEnvironment !== 'SANDBOX' || !Number.isFinite(Number(result.totalPen))) {
    throw Object.assign(new Error('No se pudo confirmar el pedido. Recupera la misma solicitud antes de crear otra venta.'), { status: 502 });
  }
  return result;
}

export async function listAdminOrdersApi(statusOrParams = '', token = null, signal) {
  const params = new URLSearchParams();
  if (typeof statusOrParams === 'string') {
    if (statusOrParams && statusOrParams !== 'TODOS') {
      params.set('status', statusOrParams);
    }
  } else if (statusOrParams && typeof statusOrParams === 'object') {
    if (statusOrParams.status && statusOrParams.status !== 'TODOS') {
      params.set('status', String(statusOrParams.status));
    }
    for (const key of ['organizationId', 'branchId']) {
      if (statusOrParams[key]) params.set(key, String(statusOrParams[key]));
    }
    if (Number.isInteger(statusOrParams.page) && statusOrParams.page >= 0) {
      params.set('page', String(statusOrParams.page));
    }
    if (Number.isInteger(statusOrParams.size) && statusOrParams.size > 0) {
      params.set('size', String(statusOrParams.size));
    }
  }
  const qs = params.toString();
  const query = qs ? `?${qs}` : '';
  const response = await httpClient(`/api/v1/admin/orders${query}`, { signal }, token);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || 'Error al listar los pedidos de suplementos.');
  }
  return response.json();
}

function orderScopeQuery(scope) {
  const params = new URLSearchParams();
  for (const key of ['organizationId', 'branchId']) if (scope?.[key]) params.set(key, scope[key]);
  return params.size ? `?${params}` : '';
}

export async function getAdminOrderApi(orderId, token = null, scope, signal) {
  const response = await httpClient(`/api/v1/admin/orders/${orderId}${orderScopeQuery(scope)}`, { signal }, token);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || 'Error al obtener el detalle del pedido.');
  }
  return response.json();
}

export async function getAdminOrderPaymentLinkApi(orderId, token = null, scope, signal) {
  const response = await httpClient(`/api/v1/admin/orders/${orderId}/payment-link${orderScopeQuery(scope)}`, { signal }, token);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.message || 'No se pudo consultar el enlace de pago.');
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export async function approveOrderPaymentApi(orderId, approvalData, token = null, scope) {
  let response;
  try { response = await httpClient(`/api/v1/admin/orders/${encodeURIComponent(orderId)}/approve-payment${orderScopeQuery(scope)}`, { method: 'POST', body: JSON.stringify(approvalData) }, token); }
  catch { throw Object.assign(new Error('No se confirmó la aprobación. Consulta el pedido o recupera la misma confirmación.'), { uncertain: true }); }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message = response.status === 409 ? 'El pedido, referencia, caja o movimiento cambió. Actualiza y revisa el turno antes de repetir.'
      : response.status === 400 ? 'Revisa el importe exacto y la evidencia del pago.'
      : response.status === 401 ? 'Tu sesión venció. Vuelve a iniciar sesión.'
      : response.status === 403 ? 'Tu cuenta no permite confirmar este pago en su ámbito.'
      : 'No se pudo confirmar la aprobación. Conserva los mismos datos y consulta el pedido.';
    throw Object.assign(new Error(message), { status: response.status, uncertain: ![400, 409].includes(response.status) });
  }
  if (body?.id !== orderId || body.paymentStatus !== 'VERIFICADO' || body.financialReviewRequired === true
      || !Number.isFinite(Number(body.verifiedAmountPen)) || Number(body.verifiedAmountPen) !== Number(approvalData.verifiedAmountPen)) {
    throw Object.assign(new Error('La respuesta no confirmó este importe o requiere revisión. Consulta el pedido antes de repetirlo.'), { uncertain: true });
  }
  return body;
}

export async function rejectOrderPaymentApi(orderId, rejectionData, token = null) {
  const response = await httpClient(`/api/v1/admin/orders/${orderId}/reject-payment`, {
    method: 'POST',
    body: JSON.stringify(rejectionData),
  }, token);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || 'Error al rechazar el comprobante de pago.');
  }
  return response.json();
}

export async function markOrderReadyForPickupApi(orderId, token = null) {
  const response = await httpClient(`/api/v1/admin/orders/${orderId}/ready-for-pickup`, {
    method: 'POST',
  }, token);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || 'Error al marcar el pedido como listo para retiro.');
  }
  return response.json();
}

export async function inspectPickupTokenApi(tokenStr, token = null) {
  const response = await httpClient(`/api/v1/admin/orders/pickup/${encodeURIComponent(tokenStr)}`, {}, token);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || 'Ticket de retiro no válido o no encontrado.');
  }
  return response.json();
}

export async function deliverOrderByTokenApi(tokenStr, deliveryData = {}, token = null) {
  const response = await httpClient(`/api/v1/admin/orders/pickup/${encodeURIComponent(tokenStr)}/deliver`, {
    method: 'POST',
    body: JSON.stringify(deliveryData),
  }, token);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || 'Error al confirmar la entrega física del pedido.');
  }
  return response.json();
}

export async function cleanupExpiredReservationsApi(token = null) {
  const response = await httpClient('/api/v1/admin/orders/cleanup-expired', {
    method: 'POST',
  }, token);
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || 'Error al liberar pedidos expirados.');
  }
  return response.json();
}
