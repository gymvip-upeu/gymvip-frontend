import { assertRepository } from '../repository/contract.js';
import { ORDER_RETURN_OPERATIONS } from '../repository/orderReturnRepository.js';
import { cashScope, isCashId } from '../model/cashRegister.js';
import { restoreReturnCommand } from '../model/orderReturn.js';
export function createOrderReturnUseCases(repository) {
  assertRepository(repository, ORDER_RETURN_OPERATIONS, 'orderReturn');
  return Object.freeze({
    detail: (order, scope, token, signal) => { if (!isCashId(order)) throw new Error('Selecciona un pedido.'); return repository.detail(order, cashScope(scope), token, signal); },
    close: async (command, scope, token) => {
      const value = restoreReturnCommand(command, scope), result = await repository.close(value, token);
      if (result?.requestId !== value.payload.requestId || result.orderId !== value.orderId || result.receiptId !== value.receiptId || !isCashId(result.settlementId) || result.revision !== value.payload.expectedRevision + 1)
        throw Object.assign(new Error('No se confirmó el cierre. Recupera el mismo intento antes de registrar otra recepción.'), { uncertain: true });
      return result;
    },
  });
}
