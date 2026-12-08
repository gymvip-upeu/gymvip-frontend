import { assertRepository } from '../repository/contract.js';
import { CLASS_RESERVATIONS_OPERATIONS } from '../repository/classReservationsRepository.js';
import { classScope, classCancellationPayload, isClassId } from '../model/classReservations.js';
export function createClassReservationsUseCases(repository) {
  assertRepository(repository, CLASS_RESERVATIONS_OPERATIONS, 'classReservations');
  function checkedId(id) { if (!isClassId(id)) throw new Error('Selecciona una clase del listado.'); return id; }
  return Object.freeze({
    list: (scope, token, signal) => repository.list(classScope(scope), token, signal),
    roster: (id, scope, token, signal) => repository.roster(checkedId(id), classScope(scope), token, signal),
    cancelClass: async (item, scope, reason, token, signal) => {
      const payload = classCancellationPayload(item, reason);
      const result = await repository.cancelClass(checkedId(item.id), classScope(scope), payload, token, signal);
      if (result?.classId !== item.id || result.status !== 'CANCELADA' || result.revision !== payload.expectedRevision + 1) {
        throw Object.assign(new Error('No pudimos confirmar la cancelación. Actualiza las clases antes de repetirla.'), { uncertain: true });
      }
      return result;
    },
  });
}
