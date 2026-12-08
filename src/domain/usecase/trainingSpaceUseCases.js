import { trainingSpaceScope, trainingSpacePayload } from '../model/trainingSpace.js';

export function createTrainingSpaceUseCases(repository) {
  return Object.freeze({
    list: (organizationId, branchId, token, signal) => repository.list(trainingSpaceScope(organizationId, branchId), token, signal),
    async save(organizationId, branchId, form, existing, token, signal) {
      const scope = trainingSpaceScope(organizationId, branchId), payload = trainingSpacePayload(form, existing);
      const result = existing ? await repository.update(scope, existing.id, payload, token, signal) : await repository.create(scope, payload, token, signal);
      if (result.name !== payload.name || result.capacity !== payload.capacity || (existing
        ? result.id !== existing.id || result.revision !== existing.revision + 1 || result.status !== payload.status
        : result.revision !== 1 || result.status !== 'ACTIVO')) {
        throw Object.assign(new Error('No pudimos confirmar el guardado. Actualiza antes de repetirlo.'), { uncertain: true });
      }
      return result;
    },
  });
}
