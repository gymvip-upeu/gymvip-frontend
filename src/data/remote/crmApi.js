import { identifiedRequest } from './identifiedRequest.js';
const url = (scope, suffix = '', query = {}) => '/api/v1/crm/followups' + suffix + '?' + new URLSearchParams({ ...scope, ...query });
export const list = (scope, query, token, signal) => identifiedRequest(url(scope, '', query), { method: 'GET', signal }, token, 'el seguimiento');
export const detail = (scope, id, token, signal) => identifiedRequest(url(scope, '/' + encodeURIComponent(id)), { method: 'GET', signal }, token, 'el detalle');
export const candidates = (scope, query, token, signal) => identifiedRequest(url(scope, '/candidates', { query }), { method: 'GET', signal }, token, 'la búsqueda de miembros');
export const command = (value, token) => identifiedRequest(url(value.scope, value.taskId ? '/' + encodeURIComponent(value.taskId) + '/commands' : ''), { method: 'POST', body: JSON.stringify(value.payload) }, token, 'el cambio de seguimiento');
