import { assertRepository } from '../repository/contract.js';
import { ORDER_RECONCILIATION_OPERATIONS } from '../repository/orderReconciliationRepository.js';
import { cashScope, isCashId } from '../model/cashRegister.js';
import { reconciliationQuery, restoreReconciliationLink } from '../model/orderReconciliation.js';
export function createOrderReconciliationUseCases(repository) {
  assertRepository(repository, ORDER_RECONCILIATION_OPERATIONS, 'orderReconciliation');
  const id = value => { if (!isCashId(value)) throw new Error('Selecciona un pedido del listado.'); return value; };
  return Object.freeze({
    list: (scope, query, token, signal) => repository.list(cashScope(scope), reconciliationQuery(query), token, signal),
    detail: (order, scope, token, signal) => repository.detail(id(order), cashScope(scope), token, signal),
    candidates: (order, scope, token, signal) => repository.candidates(id(order), cashScope(scope), token, signal),
    link: async (command, scope, token) => {
      const value = restoreReconciliationLink(command, scope), result = await repository.link(value, token);
      if (result?.requestId !== value.requestId || result.orderId !== value.orderId || result.receiptId !== value.receiptId || result.movementId !== value.movementId || result.revision !== value.expectedRevision + 1) {
        throw Object.assign(new Error('No se confirmó el vínculo. Recupera el mismo intento antes de repetirlo.'), { uncertain: true });
      }
      return result;
    },
  });
}
