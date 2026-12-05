// Scope only legacy operational APIs. Authentication, platform and own-account APIs
// deliberately do not inherit a selected enterprise. The server remains authoritative.
const operationalPath = /^\/api\/v1\/(?:(?:clients|members|facilities|dashboard|attendance|reports|memberships|coverage|catalog|supplements|group-promotions|announcements|communications)(?:\/|\?|$)|admin\/orders(?:\/|\?|$)|identity\/dni\/lookup(?:\?|$)|reminders\/communications(?:\?|$)|security\/(?:accounts|members)\/[^/?]+\/recovery(?:\?|$)|training\/(?:classes|exercises|routines)(?:\/|\?|$))/;
const planPath = /^\/api\/v1\/plans(?:\/|\?|$)/;
let current = null;
function staleContext() {
  return new globalThis.DOMException('La empresa o sesión cambió. Vuelve a consultar la vista actual.', 'AbortError');
}
export function setOperationalRequestScope(token, scope) {
  const binding = token ? { token, organizationId: scope?.organizationId || '', branchId: scope?.branchId || '' } : null;
  current = binding;
  return () => { if (current === binding) current = null; };
}
export function scopeOperationalRequest(endpoint, token) {
  const companyTariff = planPath.test(endpoint);
  if (!(companyTariff || operationalPath.test(endpoint)) || !current || !token) return { endpoint };
  if (current.token !== token) throw staleContext();
  const binding = current;
  const [path, query = ''] = endpoint.split('?');
  const params = new URLSearchParams(query);
  for (const key of ['organizationId', 'branchId']) {
    if (binding[key] && !(companyTariff && key === 'branchId')) params.set(key, binding[key]);
    else params.delete(key);
  }
  const suffix = params.toString();
  return { endpoint: path + (suffix ? '?' + suffix : ''), binding };
}
export function assertOperationalRequestCurrent(request) {
  if (request.binding && current !== request.binding) throw staleContext();
}
