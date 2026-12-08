import { businessProfilePayload, requireBusinessOrganization } from '../model/businessProfile.js';

export function createBusinessProfileUseCases(repository) {
  return Object.freeze({
    listTypes: (token, signal) => repository.listTypes(token, signal),
    read: (organizationId, token, signal) => repository.read(requireBusinessOrganization(organizationId), token, signal),
    async save(organizationId, primaryType, disciplines, revision, token, signal) {
      requireBusinessOrganization(organizationId);
      const payload = businessProfilePayload(primaryType, disciplines, revision);
      const result = await repository.save(organizationId, payload, token, signal);
      if (!result.configured || result.revision !== revision + 1 || result.primaryType !== primaryType
          || result.disciplines.length !== disciplines.length || result.disciplines.some(code => !disciplines.includes(code))) {
        throw Object.assign(new Error('No pudimos confirmar los cambios. Consulta la configuración actual.'), { uncertain: true });
      }
      return result;
    },
  });
}
