import { assertRepository } from '../../domain/repository/contract.js';
import { SCHEDULE_CHANGE_OPERATIONS } from '../../domain/repository/scheduleChangesRepository.js';
import { mapScheduleHistory } from '../mapper/scheduleChangesMapper.js';
export function createScheduleChangesRepository(remote) { assertRepository(remote, SCHEDULE_CHANGE_OPERATIONS, 'scheduleRemote'); return Object.freeze({ history: async (scope, kind, id, token, signal) => mapScheduleHistory(await remote.history(scope, kind, id, token, signal), scope, kind, id), command: (...args) => remote.command(...args) }); }
