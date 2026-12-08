import { assertRepository } from '../repository/contract.js';
import { CASH_REGISTER_OPERATIONS } from '../repository/cashRegisterRepository.js';
import { cashScope, isCashId, restoreCashCommand } from '../model/cashRegister.js';
export function createCashRegisterUseCases(repository) {
  assertRepository(repository, CASH_REGISTER_OPERATIONS, 'cashRegister');
  const id = value => { if (!isCashId(value)) throw new Error('Selecciona una caja del listado.'); return value; };
  return Object.freeze({
    list: (scope, token, signal) => repository.list(cashScope(scope), token, signal),
    detail: (register, scope, token, signal) => repository.detail(id(register), cashScope(scope), token, signal),
    export: (register, scope, token) => repository.export(id(register), cashScope(scope), token),
    execute: async (command, scope, token) => {
      const checked = restoreCashCommand(command, cashScope(scope));
      const result = await repository.execute(checked, token);
      if (result?.requestId !== checked.payload.requestId || !isCashId(result?.registerId) || checked.registerId && result.registerId !== checked.registerId
          || result.status !== (checked.kind === 'close' ? 'CERRADA' : 'ABIERTA') || !Number.isSafeInteger(result.revision) || result.revision < 0
          || checked.kind !== 'open' && result.revision !== checked.payload.expectedRevision + 1
          || ['movement', 'reverse'].includes(checked.kind) && !isCashId(result.movementId)) throw Object.assign(new Error('No pudimos confirmar el resultado. Recupera el mismo intento antes de repetir.'), { uncertain: true });
      return result;
    },
  });
}
