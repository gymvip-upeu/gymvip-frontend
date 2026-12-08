import { assertRepository } from '../repository/contract.js';
import { INVENTORY_QUARANTINE_OPERATIONS } from '../repository/inventoryQuarantineRepository.js';
import { cashScope, isCashId } from '../model/cashRegister.js';
import { quarantineQuery, restoreQuarantineCommand } from '../model/inventoryQuarantine.js';
export function createInventoryQuarantineUseCases(repository) {
  assertRepository(repository, INVENTORY_QUARANTINE_OPERATIONS, 'inventoryQuarantine');
  return Object.freeze({
    list: (scope, query, token, signal) => repository.list(cashScope(scope), quarantineQuery(query), token, signal),
    detail: (id, scope, token, signal) => { if (!isCashId(id)) throw new Error('Selecciona un lote del listado.'); return repository.detail(id, cashScope(scope), token, signal); },
    review: async (command, scope, token) => {
      const value = restoreQuarantineCommand(command, scope), result = await repository.review(value, token);
      if (result?.requestId !== value.payload.requestId || result.batchId !== value.batchId || !isCashId(result.reviewId) || result.revision !== value.payload.expectedRevision + 1)
        throw Object.assign(new Error('No se confirmó la inspección. Recupera el mismo intento antes de liberar stock otra vez.'), { uncertain: true });
      return result;
    },
  });
}
