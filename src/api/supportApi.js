import { httpClient } from './httpClient.js';
async function request(path, options, token) {
  const response = await httpClient('/api/v1/support/tickets' + path, options, token);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.message || 'No se pudo completar la operación de soporte.');
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return null;
  return response.json();
}
export const listSupportTickets = (token, signal) => request('', { signal }, token);
export const getSupportTicket = (id, token, signal) => request('/' + encodeURIComponent(id), { signal }, token);
export const createSupportTicket = (payload, token) => request('', { method: 'POST', body: JSON.stringify(payload) }, token);
export const replySupportTicket = (id, payload, token) => request('/' + encodeURIComponent(id) + '/messages', { method: 'POST', body: JSON.stringify(payload) }, token);
export const changeSupportTicketStatus = (id, payload, token) => request('/' + encodeURIComponent(id) + '/status', { method: 'POST', body: JSON.stringify(payload) }, token);
