import { httpClient } from './httpClient.js';

async function request(path, options, token) {
  const response = await httpClient(path, options, token);
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const failure = new Error(error.message || 'No se pudo completar la operación comercial.');
    failure.status = response.status;
    throw failure;
  }
  if (response.status === 204) return null;
  return response.json();
}

export const listCommercialChanges = (organizationId, token, signal) =>
  request('/api/v1/organization/commercial-changes' + (organizationId ? '?' + new URLSearchParams({ organizationId }) : ''), { signal }, token);
export const proposeCommercialChange = (payload, token) =>
  request('/api/v1/platform/commercial-changes', { method: 'POST', body: JSON.stringify(payload) }, token);
export const acceptCommercialChange = (id, version, token) =>
  request('/api/v1/organization/commercial-changes/' + encodeURIComponent(id) + '/accept', { method: 'POST', body: JSON.stringify({ version, termsAccepted: true }) }, token);
export const questionCommercialChange = (id, message, token) =>
  request('/api/v1/organization/commercial-changes/' + encodeURIComponent(id) + '/questions', { method: 'POST', body: JSON.stringify({ message }) }, token);


export const reconcileMembershipFee = (paymentId, payload, token) =>
  request('/api/v1/organization/financials/' + encodeURIComponent(paymentId) + '/reconcile-fee', { method: 'POST', body: JSON.stringify(payload) }, token);
export const recordMembershipRefund = (paymentId, payload, token) =>
  request('/api/v1/organization/financials/' + encodeURIComponent(paymentId) + '/refunds', { method: 'POST', body: JSON.stringify(payload) }, token);

export const listCommercialNotices = token => request('/api/v1/organization/commercial-changes/notices', {}, token);
