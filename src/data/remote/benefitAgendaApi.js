import { identifiedRequest } from './identifiedRequest.js';
const path = (scope, suffix = '', query = {}) => '/api/v1/loyalty/benefit-agenda' + suffix + '?' + new URLSearchParams({ ...scope, ...query });
export const list = (scope, range, token, signal) => identifiedRequest(path(scope, '', range), { method: 'GET', signal }, token, 'la agenda de beneficios');
export const detail = (scope, id, token, signal) => identifiedRequest(path(scope, '/requests/' + encodeURIComponent(id)), { method: 'GET', signal }, token, 'el detalle de la cita');
export const candidates = (scope, search, token, signal) => identifiedRequest(path(scope, '/responsibles', { search }), { method: 'GET', signal }, token, 'los responsables de esta sede');
export const availability = (value, token, signal) => identifiedRequest(path(value.scope, '/requests/' + encodeURIComponent(value.requestId) + '/availability', { responsibleId: value.payload.responsibleId, startsAtLima: value.payload.startsAtLima, durationMinutes: value.payload.durationMinutes }), { method: 'GET', signal }, token, 'la disponibilidad del horario');
export const command = (value, token) => identifiedRequest(path(value.scope, '/requests/' + encodeURIComponent(value.requestId) + '/commands'), { method: 'POST', body: JSON.stringify(value.payload) }, token, 'la operación de agenda');
