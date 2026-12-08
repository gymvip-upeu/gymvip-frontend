import { requireBusinessOrganization } from './businessProfile.js';

export function trainingSpaceScope(organizationId, branchId) {
  requireBusinessOrganization(organizationId); requireBusinessOrganization(branchId);
  return { organizationId, branchId };
}

export function trainingSpacePayload(form, existing = null) {
  const name = String(form.name || '').trim(), capacity = Number(form.capacity);
  if (!name || name.length > 100 || !/^\d+$/.test(String(form.capacity)) || !Number.isInteger(capacity) || capacity < 1 || capacity > 1000) {
    throw new Error('Indica un nombre de hasta 100 caracteres y un aforo entero entre 1 y 1000.');
  }
  if (!existing) return { name, capacity };
  if (!['ACTIVO', 'INACTIVO'].includes(form.status) || !Number.isSafeInteger(existing.revision) || existing.revision < 1) {
    throw new Error('Actualiza el espacio antes de guardar.');
  }
  return { name, capacity, status: form.status, expectedRevision: existing.revision };
}
