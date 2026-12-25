function normalizeSegment(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9._@-]/g, '_');
}

/**
 * Construye el scope de almacenamiento por usuario, empresa y sede.
 * Devuelve null cuando no existe un usuario autenticado identificable
 * para evitar cualquier fallback silencioso a almacenamiento global.
 */
export function buildUserStorageScope(user) {
  if (!user || typeof user !== 'object') return null;
  const userId = user.id || user.userId || user.sub || '';
  const email = user.email || '';
  if (!userId && !email) return null;
  return {
    userId,
    email,
    organizationId: user.organizationId || user.companyId || user.empresaId || '',
    branchId: user.branchId || user.sedeId || '',
  };
}

/**
 * Genera una clave de localStorage/sessionStorage aislada por scope.
 * Devuelve null si el scope es inválido o anónimo.
 */
export function getScopedStorageKey(baseKey, userOrScope) {
  if (!baseKey) return null;
  const scope = buildUserStorageScope(userOrScope);
  if (!scope || (!scope.userId && !scope.email)) return null;
  const user = normalizeSegment(scope.userId || scope.email);
  const org = normalizeSegment(scope.organizationId || 'global');
  const branch = normalizeSegment(scope.branchId || 'all');
  return `${baseKey}::u:${user}::org:${org}::br:${branch}`;
}
