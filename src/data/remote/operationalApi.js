import { httpClient } from './httpClient.js';

const scopeQuery = scope => {
  const query = new URLSearchParams(Object.entries(scope || {}).filter(([key, value]) => key !== 'signal' && value !== '' && value != null));
  return query.size ? '?' + query : '';
};
async function read(path, options, token, fallback, { array = false, empty = false } = {}) {
  const response = await httpClient(path, options, token);
  const body = empty && response.ok ? undefined : await response.json().catch(() => null);
  if (!response.ok || (array && !Array.isArray(body))) {
    throw Object.assign(new Error(body?.message || fallback), { status: response.status });
  }
  if (!empty && body == null) throw new Error('El servidor devolvió una respuesta incompleta. Vuelve a consultar antes de continuar.');
  return body;
}
export const setFirstPassword = (newPassword, token) => read('/api/v1/auth/first-password', { method: 'POST', body: JSON.stringify({ newPassword }) }, token, 'No se pudo actualizar la contraseña.', { empty: true });
export const revokeOtherSessions = token => read('/api/v1/auth/revoke-other-sessions', { method: 'POST' }, token, 'No se pudieron cerrar las demás sesiones.', { empty: true });
export const requestPasswordReset = email => read('/api/v1/auth/password-reset/request', { method: 'POST', body: JSON.stringify({ email: email.trim() }) }, null, 'No se pudo solicitar el enlace. Reintenta en unos minutos.', { empty: true });
export const confirmAccountPassword = ({ token, newPassword, recovery }) => read('/api/v1/auth/' + (recovery ? 'password-reset/confirm' : 'activate'), { method: 'POST', body: JSON.stringify({ token, newPassword }) }, null, 'No se pudo guardar la contraseña. Intenta nuevamente.');
export const requestCredentialRecovery = (target, credentials, token, signal) => read(`/api/v1/security/${target.kind === 'member' ? 'members' : 'accounts'}/${encodeURIComponent(target.id)}/recovery${scopeQuery({ organizationId: target.organizationId, branchId: target.branchId })}`, { method: 'POST', body: JSON.stringify(credentials), signal }, token, 'No se pudo solicitar la recuperación. Revisa tus permisos y vuelve a intentarlo.');
export const listEnterpriseBranches = (token, { signal, ...scope } = {}) => read('/api/v1/enterprise/branches' + scopeQuery(scope), { signal }, token, 'No se pudieron consultar las sedes autorizadas.', { array: true });
export async function createEnterpriseBranch(payload, token, organizationId) {
  const result = await read('/api/v1/enterprise/branches' + scopeQuery({ organizationId }),
    { method: 'POST', body: JSON.stringify(payload) }, token, 'No se pudo registrar la nueva sede.');
  if (!result.id || typeof result.code !== 'string' || !result.code.trim()) {
    throw new Error('No se pudo confirmar el código de la sede. Consulta el listado antes de reintentar.');
  }
  return result;
}
export const updateEnterpriseBranch = (branch, action, token, organizationId) => read(`/api/v1/enterprise/branches/${encodeURIComponent(branch.id)}/${action}${scopeQuery({ organizationId })}`, action === 'primary' ? { method: 'PUT' } : { method: 'PATCH', body: JSON.stringify({ published: !branch.published }) }, token, 'No se pudo actualizar la sede.', { empty: true });
function branchManagerPath(branchId, organizationId) {
  return `/api/v1/enterprise/branches/${encodeURIComponent(branchId)}/manager${scopeQuery({ organizationId })}`;
}
export const readBranchManager = (branchId, organizationId, token, signal) => read(branchManagerPath(branchId, organizationId), { signal }, token, 'No se pudo consultar el gerente de la sede.');
export const assignBranchManager = (branchId, organizationId, payload, token, signal) => read(branchManagerPath(branchId, organizationId), { method: 'PUT', body: JSON.stringify(payload), signal }, token, 'No se pudo guardar el gerente de la sede.');
export const listMembershipTransfers = (scope, token, signal) => read('/api/v1/membership-transfers' + scopeQuery(scope), { signal }, token, 'No se pudieron consultar los traslados.', { array: true });
const transferPolicyPath = (id, organizationId) => '/api/v1/plans/' + encodeURIComponent(id) + '/transfer-policy' + scopeQuery({ organizationId });
export const readPlanTransferPolicy = (id, organizationId, token, signal) => read(transferPolicyPath(id, organizationId), { signal }, token, 'No se pudo consultar la política de traslado.');
export async function updatePlanTransferPolicy(id, command, organizationId, token) {
  const result = await read(transferPolicyPath(id, organizationId), { method: 'PATCH', body: JSON.stringify(command) }, token, 'Actualiza la política antes de volver a guardar.');
  if (result.allowed !== command.allowed || !Number.isInteger(result.revision) || result.revision <= command.expectedRevision) throw new Error('No se confirmó el cambio. Actualiza la política antes de reintentar.');
  return result;
}
export async function decideMembershipTransfer(id, command, scope, token) {
  const result = await read('/api/v1/membership-transfers/' + encodeURIComponent(id) + '/decision' + scopeQuery(scope),
    { method: 'POST', body: JSON.stringify(command) }, token, 'No se pudo confirmar la decisión. Actualiza el listado antes de reintentar.');
  if (result.id !== id || result.status !== command.status) throw new Error('Actualiza los traslados para confirmar el resultado de la operación.');
  return result;
}
export const listFinancialBreakdown = (token, scope = {}, signal) => read('/api/v1/organization/financials' + (scopeQuery(scope) || '?'), { signal }, token, 'No se pudo consultar el desglose financiero.');
export const listReminderCommunications = (token, signal) => read('/api/v1/reminders/communications', { signal }, token, 'No se pudo consultar el estado de los recordatorios.', { array: true });
export const getSystemHealth = (token, signal) => read('/api/v1/system/status', { signal }, token, 'Consulta de salud fallida');
export const getAccessInvitation = (id, token) => read(`/api/v1/members/access-invitations/${encodeURIComponent(id)}`, {}, token, 'No se pudo consultar el envío.');
export const resendAccessInvitation = (id, token) => read(`/api/v1/members/access-invitations/${encodeURIComponent(id)}/resend`, { method: 'POST' }, token, 'No se pudo renovar la invitación. Espera un minuto antes de reintentar.');
export const listAnnouncementDrafts = (token, signal) => read('/api/v1/announcements/drafts', { signal }, token, 'No se pudo completar la operación con el aviso.', { array: true });
export const createAnnouncementDraft = (draft, token) => read('/api/v1/announcements/drafts', { method: 'POST', body: JSON.stringify(draft) }, token, 'No se pudo completar la operación con el aviso.');
export const publishAnnouncementDraft = (id, token) => read(`/api/v1/announcements/drafts/${encodeURIComponent(id)}/publish`, { method: 'PATCH' }, token, 'No se pudo completar la operación con el aviso.', { empty: true });

/** Closed set of company workspace reads. A caller cannot supply a URL. */
export function readWorkspaceSection(section, parameters, token, signal) {
  const endpoints = {
    clients: () => '/api/v1/clients' + scopeQuery(parameters),
    metrics: () => '/api/v1/dashboard/metrics' + scopeQuery(parameters),
    coverage: () => '/api/v1/coverage' + scopeQuery({ state: 'ALERTAS', size: 8, ...parameters }),
    paymentMethods: () => '/api/v1/memberships/payment-methods',
    paymentLinks: () => '/api/v1/memberships/payment-links/config',
    branches: () => '/api/v1/platform/organizations/' + encodeURIComponent(parameters.organizationId) + '/branches',
  };
  if (!Object.hasOwn(endpoints, section)) throw new Error('No se puede consultar esta sección.');
  return read(endpoints[section](), { signal }, token, 'No se pudo cargar esta sección.');
}
