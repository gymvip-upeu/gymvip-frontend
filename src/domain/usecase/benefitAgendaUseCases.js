import { assertRepository } from '../repository/contract.js';
import { AGENDA_OPERATIONS } from '../repository/benefitAgendaRepository.js';
import { cashScope, isCashId } from '../model/cashRegister.js';
import { agendaRange, restoreAgendaCommand } from '../model/benefitAgenda.js';
import { hasControlCharacters } from '../model/inputText.js';
export function createBenefitAgendaUseCases(repository) {
  assertRepository(repository, AGENDA_OPERATIONS, 'benefitAgenda'); return Object.freeze({
    list: (scope, from, until, page, token, signal) => repository.list(cashScope(scope), agendaRange(from, until, page), token, signal),
    detail: (scope, id, token, signal) => { if (!isCashId(id)) throw new Error('Selecciona una solicitud de beneficio.'); return repository.detail(cashScope(scope), id, token, signal); },
    candidates: (scope, search, token, signal) => { const q = String(search || '').trim(); if (q.length < 2 || q.length > 80 || hasControlCharacters(q)) throw new Error('Escribe entre 2 y 80 caracteres del nombre.'); return repository.candidates(cashScope(scope), q, token, signal); },
    availability: (scope, input, token, signal) => { const value = restoreAgendaCommand(input, scope); if (value.payload.action !== 'SCHEDULE') throw new Error('Selecciona un horario para consultar.'); return repository.availability(value, token, signal); },
    command: async (scope, command, token) => { const value = restoreAgendaCommand(command, scope), result = await repository.command(value, token); if (result?.requestId !== value.payload.requestId || !isCashId(result.appointmentId) || value.appointmentId && result.appointmentId !== value.appointmentId || result.revision !== (value.appointmentId ? value.payload.expectedAppointmentRevision + 1 : 0)) throw Object.assign(new Error('Recupera el mismo intento para confirmar el resultado de agenda.'), { uncertain: true }); return result; },
  });
}
