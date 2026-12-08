import { identifiedRequest } from './identifiedRequest.js';
const path = (scope, kind, id, suffix) => (kind === 'CLASS' ? '/api/v1/training/classes/' : '/api/v1/enterprise/ops/hr/shifts/') + encodeURIComponent(id) + suffix + '?' + new URLSearchParams(scope);
export const history = (scope, kind, id, token, signal) => identifiedRequest(path(scope, kind, id, '/schedule-history'), { method: 'GET', signal }, token, 'el historial de horario');
export const command = (value, token) => identifiedRequest(path(value.scope, value.kind, value.resourceId, value.kind === 'CLASS' ? '/reschedule' : '/commands'), { method: 'POST', body: JSON.stringify(value.payload) }, token, 'el cambio de horario');
