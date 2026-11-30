const corporateRoles = new Set(['SUPER_ADMIN', 'ADMIN_EMPRESA', 'ADMIN', 'GERENTE_GENERAL', 'GERENTE', 'AUDITOR_EMPRESA', 'AUDITOR', 'CONTADOR', 'RECURSOS_HUMANOS']);
export function isCorporateOperator(user) {
  return (user?.roles || []).some(role => corporateRoles.has(String(role).toUpperCase().replace(/^ROLE_/, '')));
}
export function filterOperationalBranches(rows, organizationId, corporate, assignedBranchId) {
  const input=Array.isArray(rows)?rows:[];
  const singleAuthorized = !assignedBranchId && input.length===1;
  return input.filter(branch => branch.status === 'ACTIVO'
    && (!organizationId || String(branch.organizationId) === String(organizationId))
    && (corporate || singleAuthorized || Boolean(assignedBranchId) && String(branch.id) === String(assignedBranchId)));
}
export function initialOperationalBranch(rows, preferred) {
  if (preferred && rows.some(branch => String(branch.id) === String(preferred))) return String(preferred);
  return rows.length === 1 ? String(rows[0].id) : '';
}
