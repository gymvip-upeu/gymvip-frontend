import { assertRepository } from '../../domain/repository/contract.js';
import { TRAINING_SPACE_OPERATIONS } from '../../domain/repository/trainingSpaceRepository.js';

function spaceFromDto(space, branchId) {
  if (!space || typeof space.id !== 'string' || !/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(space.id)
      || String(space.branchId).toLowerCase() !== branchId.toLowerCase() || !/^ESP-[A-F0-9]{6}$/.test(space.code)
      || typeof space.name !== 'string' || !space.name.trim() || space.name.length > 100
      || !Number.isInteger(space.capacity) || space.capacity < 1 || space.capacity > 1000
      || !['ACTIVO', 'INACTIVO'].includes(space.status) || !Number.isSafeInteger(space.revision) || space.revision < 1) {
    throw new Error('No pudimos interpretar los espacios de esta sede. Actualiza el listado.');
  }
  return { id: space.id, branchId: space.branchId, code: space.code, name: space.name, capacity: space.capacity, status: space.status, revision: space.revision };
}

export function createTrainingSpaceRepository(remote) {
  assertRepository(remote, TRAINING_SPACE_OPERATIONS, 'trainingSpace');
  return Object.freeze({
    async list(scope, token, signal) {
      const result = await remote.list(scope, token, signal);
      if (!Array.isArray(result)) throw new Error('No pudimos confirmar el listado de espacios.');
      const values = result.map(space => spaceFromDto(space, scope.branchId));
      if (new Set(values.map(space => space.id)).size !== values.length) throw new Error('Actualiza el listado de espacios.');
      return values;
    },
    create: async (scope, payload, token, signal) => spaceFromDto(await remote.create(scope, payload, token, signal), scope.branchId),
    update: async (scope, id, payload, token, signal) => spaceFromDto(await remote.update(scope, id, payload, token, signal), scope.branchId),
  });
}
