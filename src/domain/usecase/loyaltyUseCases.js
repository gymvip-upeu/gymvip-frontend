import { assertRepository } from '../repository/contract.js';
import { LOYALTY_OPERATIONS } from '../repository/loyaltyRepository.js';
import { cashScope, isCashId } from '../model/cashRegister.js';
import { restoreLoyaltyCommand } from '../model/loyalty.js';
export function createLoyaltyUseCases(repository) {
  assertRepository(repository, LOYALTY_OPERATIONS, 'loyalty');
  return Object.freeze({
    candidates: (scope, query, token, signal) => { const value = String(query || '').trim(); if (value.length < 2 || value.length > 80) throw new Error('Busca por nombre o código (2–80 caracteres).'); return repository.candidates(cashScope(scope), value, token, signal); },
    summary: (scope, client, token, signal) => { if (!isCashId(client)) throw new Error('Selecciona un miembro del directorio.'); return repository.summary(cashScope(scope), client, token, signal); },
    command: async (scope, input, token) => { const value = restoreLoyaltyCommand(input, scope), result = await repository.command(value, token);
      if (result?.requestId !== value.payload.requestId || result.clientId !== value.clientId || result.revision !== value.payload.expectedRevision + 1) throw Object.assign(new Error('No se confirmó el ajuste. Recupera el mismo intento antes de registrar otro.'), { uncertain: true }); return result;
    },
  });
}
