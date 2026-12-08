import { identifiedRequest } from './identifiedRequest.js';
const url = (scope, suffix = '', query = {}) => '/api/v1/loyalty/clients' + suffix + '?' + new URLSearchParams({ ...scope, ...query });
export const candidates = (scope, query, token, signal) => identifiedRequest(url(scope, '', { query }), { method: 'GET', signal }, token, 'la búsqueda');
export const summary = (scope, client, token, signal) => identifiedRequest(url(scope, '/' + encodeURIComponent(client)), { method: 'GET', signal }, token, 'el saldo de puntos');
export const command = (value, token) => identifiedRequest(url(value.scope, '/' + encodeURIComponent(value.clientId) + '/commands'), { method: 'POST', body: JSON.stringify(value.payload) }, token, 'el cambio de fidelización');
