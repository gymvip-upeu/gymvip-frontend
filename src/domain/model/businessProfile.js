export const BUSINESS_TYPE_CODES = Object.freeze(['GYM', 'CROSSFIT', 'PILATES', 'YOGA', 'DANCE', 'MARTIAL_ARTS']);

export function requireBusinessOrganization(organizationId) {
  if (typeof organizationId !== 'string' || !/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(organizationId)) {
    throw new Error('Selecciona una empresa antes de configurar sus actividades.');
  }
  return organizationId;
}

export function businessProfilePayload(primaryType, disciplines, expectedRevision) {
  if (!BUSINESS_TYPE_CODES.includes(primaryType) || !Array.isArray(disciplines) || disciplines.length < 1
      || disciplines.length > BUSINESS_TYPE_CODES.length || disciplines.some(code => !BUSINESS_TYPE_CODES.includes(code))
      || new Set(disciplines).size !== disciplines.length || !disciplines.includes(primaryType)) {
    throw new Error('Selecciona un tipo principal y actividades válidas, sin duplicarlas.');
  }
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) throw new Error('Actualiza la configuración antes de guardar.');
  return { primaryType, disciplines: [...disciplines], expectedRevision };
}
