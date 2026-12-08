import { BUSINESS_TYPE_CODES, businessProfilePayload } from '../../domain/model/businessProfile.js';

const invalid = () => { throw new Error('No se pudo interpretar la configuración. Actualiza antes de continuar.'); };

export function businessTypesFromDto(data) {
  if (!Array.isArray(data) || !data.length || data.length > BUSINESS_TYPE_CODES.length) return invalid();
  const codes = new Set();
  return data.map(type => {
    if (!type || !BUSINESS_TYPE_CODES.includes(type.code) || codes.has(type.code)
        || typeof type.label !== 'string' || !type.label.trim() || type.label.length > 80
        || typeof type.activityLabel !== 'string' || !type.activityLabel.trim() || type.activityLabel.length > 80) return invalid();
    codes.add(type.code);
    return { code: type.code, label: type.label, activityLabel: type.activityLabel };
  });
}

export function businessProfileFromDto(data, organizationId) {
  if (!data || typeof data.organizationId !== 'string' || data.organizationId.toLowerCase() !== organizationId.toLowerCase()
      || typeof data.configured !== 'boolean' || !Number.isSafeInteger(data.revision) || !Array.isArray(data.disciplines)) return invalid();
  if (!data.configured) {
    if (data.revision !== 0 || data.primaryType !== null || data.disciplines.length) return invalid();
    return { organizationId, configured: false, primaryType: '', disciplines: [], revision: 0 };
  }
  if (data.revision < 1) return invalid();
  const values = businessProfilePayload(data.primaryType, data.disciplines, data.revision);
  return { organizationId, configured: true, primaryType: values.primaryType, disciplines: values.disciplines, revision: data.revision };
}
