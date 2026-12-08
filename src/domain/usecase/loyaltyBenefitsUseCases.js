import { assertRepository } from '../repository/contract.js';
import { BENEFIT_OPERATIONS } from '../repository/loyaltyBenefitsRepository.js';
import { BENEFIT_REQUEST_STATES, restoreBenefitCommand } from '../model/loyaltyBenefits.js';
import { cashScope, isCashId } from '../model/cashRegister.js';
const pageNumber = page => { if (!Number.isInteger(page) || page < 0 || page > 5000) throw new Error('Revisa la página.'); return page; };
export function createLoyaltyBenefitsUseCases(repository) {
  assertRepository(repository, BENEFIT_OPERATIONS, 'benefits');
  return Object.freeze({
    list: (scope, page, token, signal) => repository.list(cashScope(scope), pageNumber(page), token, signal),
    detail: (scope, id, token, signal) => { if (!isCashId(id)) throw new Error('Selecciona un beneficio.'); return repository.detail(cashScope(scope), id, token, signal); },
    queue: (scope, status, page, token, signal) => { if (status !== 'ALL' && !Object.hasOwn(BENEFIT_REQUEST_STATES, status)) throw new Error('Selecciona estado.'); return repository.queue(cashScope(scope), status, pageNumber(page), token, signal); },
    command: async (scope, input, token) => { const value = restoreBenefitCommand(input, scope), result = await repository.command(value, token), refund = value.kind === 'REQUEST' && value.payload.action === 'CANCEL';
      if (result?.requestId !== value.payload.requestId || !isCashId(result.entityId) || value.entityId && result.entityId !== value.entityId || result.revision !== (value.payload.action === 'CREATE' ? 0 : value.payload.expectedRevision + 1) || (refund ? !Number.isInteger(result.balanceRevision) || result.balanceRevision < 1 : result.balanceRevision != null)) throw Object.assign(new Error('No se confirmó el resultado. Recupera el mismo intento antes de registrar otro.'), { uncertain: true }); return result;
    },
  });
}
