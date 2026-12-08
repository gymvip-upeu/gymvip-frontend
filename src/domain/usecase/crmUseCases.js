import { assertRepository } from '../repository/contract.js';
import { CRM_OPERATIONS } from '../repository/crmRepository.js';
import { crmQuery, restoreCrmCommand } from '../model/crm.js';
import { cashScope, isCashId } from '../model/cashRegister.js';
export function createCrmUseCases(repository) {
  assertRepository(repository, CRM_OPERATIONS, 'crm');
  return Object.freeze({
    list: (scope, query, token, signal) => repository.list(cashScope(scope), crmQuery(query), token, signal),
    detail: (scope, id, token, signal) => { if (!isCashId(id)) throw new Error('Selecciona un seguimiento del listado.'); return repository.detail(cashScope(scope), id, token, signal); },
    candidates: (scope, query, token, signal) => { const text = String(query || '').trim(); if (text.length < 2 || text.length > 80) throw new Error('Busca por nombre o código (2–80 caracteres).'); return repository.candidates(cashScope(scope), text, token, signal); },
    command: async (scope, input, token) => { const value = restoreCrmCommand(input, scope), result = await repository.command(value, token);
      if (result?.requestId !== value.payload.requestId || !isCashId(result.taskId) || value.taskId && result.taskId !== value.taskId || result.revision !== (value.payload.action === 'CREATE' ? 0 : value.payload.expectedRevision + 1)) throw Object.assign(new Error('No se confirmó el cambio. Recupera el mismo intento antes de registrar otro.'), { uncertain: true });
      return result;
    },
  });
}
