import { httpClient } from './httpClient.js';
async function request(path, options, token) {
  const response = await httpClient('/api/v1/member-app/inbox' + path, options, token);
  if (!response.ok) throw new Error('No se pudo actualizar la bandeja personal. Intenta nuevamente.');
  return response.status === 204 ? null : response.json();
}
export async function listInbox(token) {
  const payload = await request('?archived=false', {}, token);
  if (!Array.isArray(payload)) throw new Error('La bandeja personal devolvió una respuesta incompleta.');
  return payload;
}
export async function getInboxUnreadCount(token) {
  const payload = await request('/unread-count', {}, token);
  if (!Number.isSafeInteger(payload?.unreadCount) || payload.unreadCount < 0) throw new Error('No se pudo confirmar el total de notificaciones sin leer.');
  return payload.unreadCount;
}
export const markInboxRead = (id, token) => request('/' + encodeURIComponent(id) + '/read', { method: 'POST' }, token);
