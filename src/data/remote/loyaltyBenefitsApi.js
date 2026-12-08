import { identifiedRequest } from './identifiedRequest.js';
const path = (scope, root, suffix = '', query = {}) => '/api/v1/loyalty/' + root + suffix + '?' + new URLSearchParams({ ...scope, ...query });
export const list = (scope, page, token, signal) => identifiedRequest(path(scope, 'benefits', '', { page }), { method: 'GET', signal }, token, 'el catálogo de beneficios');
export const detail = (scope, id, token, signal) => identifiedRequest(path(scope, 'benefits', '/' + encodeURIComponent(id)), { method: 'GET', signal }, token, 'el detalle del beneficio');
export const queue = (scope, status, page, token, signal) => identifiedRequest(path(scope, 'benefit-requests', '', { status, page }), { method: 'GET', signal }, token, 'las solicitudes de beneficios');
export const command = (value, token) => identifiedRequest(path(value.scope, value.kind === 'CATALOG' ? 'benefits' : 'benefit-requests', value.entityId ? '/' + encodeURIComponent(value.entityId) + '/commands' : ''), { method: 'POST', body: JSON.stringify(value.payload) }, token, 'la operación de beneficio');
