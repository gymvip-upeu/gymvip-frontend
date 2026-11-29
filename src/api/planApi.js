// ==============================================================================
// GYM VIP — API de Catálogo de Planes (HU-06)
// ==============================================================================

import { httpClient } from './httpClient.js';

export async function listPlansApi(status = null, token = null, organizationId = null) {
  const params = new URLSearchParams();
  if (status && status !== 'ALL') params.set('status', status);
  if (organizationId) params.set('organizationId', organizationId);
  const query = params.size ? `?${params}` : '';
  const response = await httpClient(`/api/v1/plans${query}`, {}, token);

  if (!response.ok) {
    const errJson = await response.json().catch(() => ({}));
    throw new Error(errJson.message || 'Error al obtener la lista de planes.');
  }

  return response.json();
}

export async function getPlanByIdApi(id, token = null, organizationId = null) {
  const response = await httpClient(`/api/v1/plans/${id}${organizationQuery(organizationId)}`, {}, token);

  if (!response.ok) {
    const errJson = await response.json().catch(() => ({}));
    throw new Error(errJson.message || 'Plan no encontrado.');
  }

  return response.json();
}

export async function createPlanApi(planData, token = null, organizationId = null) {
  const response = await httpClient(`/api/v1/plans${organizationQuery(organizationId)}`, {
    method: 'POST',
    body: JSON.stringify(planData),
  }, token);

  if (!response.ok) {
    const errJson = await response.json().catch(() => ({}));
    throw new Error(errJson.message || 'Error al crear el plan.');
  }

  return response.json();
}

export async function updatePlanApi(id, planData, token = null, organizationId = null) {
  const response = await httpClient(`/api/v1/plans/${id}${organizationQuery(organizationId)}`, {
    method: 'PUT',
    body: JSON.stringify(planData),
  }, token);

  if (!response.ok) {
    const errJson = await response.json().catch(() => ({}));
    throw new Error(errJson.message || 'Error al actualizar el plan.');
  }

  return response.json();
}

export async function setPlanStatusApi(id, status, token = null, organizationId = null) {
  const response = await httpClient(`/api/v1/plans/${id}/status${organizationQuery(organizationId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  }, token);

  if (!response.ok) {
    const errJson = await response.json().catch(() => ({}));
    throw new Error(errJson.message || 'Error al actualizar el estado del plan.');
  }

  return response.json();
}

function organizationQuery(organizationId) {
  return organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : '';
}
