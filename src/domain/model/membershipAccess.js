const UUID = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
export const FAMILY_RELATIONSHIPS = Object.freeze([
  { value: 'PAREJA', label: 'Pareja' }, { value: 'HIJO_A', label: 'Hijo o hija' },
  { value: 'PADRE_MADRE', label: 'Padre o madre' }, { value: 'OTRO', label: 'Otro vínculo autorizado' },
]);
export const isMembershipUuid = value => typeof value === 'string' && UUID.test(value);
export function isAccessDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}
export function membershipAccessScope(organizationId, branchId) {
  if (!isMembershipUuid(organizationId) || (branchId && !isMembershipUuid(branchId))) throw new Error('Selecciona una empresa y un ámbito válido para consultar la modalidad.');
  return { organizationId, ...(branchId ? { branchId } : {}) };
}
export function studentVerificationPayload(values, current, requestId) {
  if (!isMembershipUuid(requestId) || !values.institution?.trim() || values.institution.trim().length > 160
      || !values.evidenceReference?.trim() || values.evidenceReference.trim().length > 200 || !isAccessDate(values.validFrom)
      || !isAccessDate(values.validUntil) || values.validUntil < values.validFrom || values.evidenceReviewed !== true) {
    throw new Error('Revisa institución, evidencia, vigencia y confirmación de la revisión estudiantil.');
  }
  return { requestId, expectedVerificationId: current?.id || null, institution: values.institution.trim(), evidenceReference: values.evidenceReference.trim(),
    validFrom: values.validFrom, validUntil: values.validUntil, evidenceReviewed: true };
}
export function familyAssignmentPayload(period, beneficiaryClientId, relationship, consentConfirmed) {
  if (!period || period.accessTerms?.mode !== 'FAMILY' || !period.paid || period.cancelled || !isMembershipUuid(beneficiaryClientId)
      || !FAMILY_RELATIONSHIPS.some(item => item.value === relationship) || consentConfirmed !== true
      || !Number.isSafeInteger(period.familyRevision) || period.familyRevision < 0) {
    throw new Error('Selecciona un período familiar pagado, beneficiario y vínculo, y confirma el consentimiento.');
  }
  return { beneficiaryClientId, relationship, consentConfirmed: true, expectedRevision: period.familyRevision };
}
