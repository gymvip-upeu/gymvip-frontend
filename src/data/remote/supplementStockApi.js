// ==============================================================================
// GYM VIP — API de Control de Stock y Kardex de Suplementos
// ==============================================================================

import { httpClient } from './httpClient.js';
import { stockSummaryFromDto, stockSummariesFromDto } from '../mapper/stockSummaryMapper.js';

export async function getSupplementStockApi(supplementId, token = null) {
  const response = await httpClient(`/api/v1/supplements/${supplementId}/stock`, {}, token);
  if (!response.ok) {
    const errJson = await response.json().catch(() => ({}));
    throw new Error(errJson.message || 'Error al obtener stock del suplemento.');
  }
  return stockSummaryFromDto(await response.json().catch(() => null), supplementId);
}

export async function recordStockMovementApi(supplementId, movementData, token = null) {
  const response = await httpClient(`/api/v1/supplements/${supplementId}/stock/movement`, {
    method: 'POST',
    body: JSON.stringify(movementData),
  }, token);
  if (!response.ok) {
    const errJson = await response.json().catch(() => ({}));
    throw new Error(errJson.message || 'Error al registrar movimiento de stock.');
  }
  return response.json();
}

export async function getStockMovementsApi(supplementId, limit = 50, token = null) {
  const response = await httpClient(`/api/v1/supplements/${supplementId}/stock/movements?limit=${limit}`, {}, token);
  if (!response.ok) {
    const errJson = await response.json().catch(() => ({}));
    throw new Error(errJson.message || 'Error al obtener el historial de movimientos.');
  }
  return response.json();
}

export async function getStockAlertsApi(token = null) {
  const response = await httpClient('/api/v1/supplements/stock/alerts', {}, token);
  if (!response.ok) {
    const errJson = await response.json().catch(() => ({}));
    throw new Error(errJson.message || 'Error al consultar alertas de stock.');
  }
  return stockSummariesFromDto(await response.json().catch(() => null));
}

export async function listBranchSupplementStockApi(branchId, token) {
  const res = await httpClient('/api/v1/supplements/stock?' + new URLSearchParams({ branchId }), {}, token);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.message || 'No se pudo consultar el stock de la sede.');
  return stockSummariesFromDto(body);
}

export async function receiveSupplementStockApi(supplementId, payload, token) {
  const res = await httpClient('/api/v1/supplements/' + encodeURIComponent(supplementId) + '/stock/entries',
    { method: 'POST', body: JSON.stringify(payload) }, token);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.message || 'No se pudo registrar la entrada de stock.');
  return body;
}
