import { identifiedRequest } from './identifiedRequest.js';
const path = (scope, suffix = '', query = {}) => '/api/v1/crm/campaigns' + suffix + '?' + new URLSearchParams({ ...scope, ...query });
export const list = (scope, page, token, signal) => identifiedRequest(path(scope, '', { page }), { method: 'GET', signal }, token, 'la lista de campañas');
export const detail = (scope, id, token, signal) => identifiedRequest(path(scope, '/' + encodeURIComponent(id)), { method: 'GET', signal }, token, 'el detalle');
export const preview = (scope, segment, token, signal) => identifiedRequest(path(scope, '/audience', { segment }), { method: 'GET', signal }, token, 'la audiencia');
export const command = (value, token) => identifiedRequest(path(value.scope, value.campaignId ? '/' + encodeURIComponent(value.campaignId) + '/commands' : ''), { method: 'POST', body: JSON.stringify(value.payload) }, token, 'la operación de campaña');
