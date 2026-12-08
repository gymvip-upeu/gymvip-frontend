import { assertRepository } from '../repository/contract.js';
import { SCHEDULE_CHANGE_OPERATIONS } from '../repository/scheduleChangesRepository.js';
import { cashScope, isCashId } from '../model/cashRegister.js';
import { restoreScheduleCommand } from '../model/scheduleChanges.js';
export function createScheduleChangesUseCases(repository) {
  assertRepository(repository, SCHEDULE_CHANGE_OPERATIONS, 'scheduleChanges'); return Object.freeze({
    history: (scope, kind, id, token, signal) => { if (!['CLASS', 'SHIFT'].includes(kind) || !isCashId(id)) throw new Error('Selecciona un recurso.'); return repository.history(cashScope(scope), kind, id, token, signal); },
    command: async (scope, kind, id, command, token) => { const c = restoreScheduleCommand(command, scope, kind, id), result = await repository.command(c, token), status = kind === 'CLASS' ? 'PROGRAMADA' : c.payload.action === 'CANCEL' ? 'CANCELADO' : 'PROGRAMADO'; if (result?.requestId !== c.payload.requestId || result.resourceId !== id || result.kind !== kind || result.revision !== c.payload.expectedRevision + 1 || result.status !== status) throw Object.assign(new Error('No se confirmó el cambio. Recupera el mismo intento antes de registrar otro.'), { uncertain: true }); return result; },
  });
}
