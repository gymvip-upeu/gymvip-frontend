import { assertRepository } from '../../domain/repository/contract.js';
import { CLASS_RESERVATIONS_OPERATIONS } from '../../domain/repository/classReservationsRepository.js';
import { mapTrainingClasses, mapClassRoster } from '../mapper/classReservationsMapper.js';
export function createClassReservationsRepository(remote) {
  assertRepository(remote, CLASS_RESERVATIONS_OPERATIONS, 'classReservationsRemote');
  return Object.freeze({
    list: async (scope, token, signal) => mapTrainingClasses(await remote.list(scope, token, signal), scope),
    roster: async (...args) => mapClassRoster(await remote.roster(...args)),
    cancelClass: (...args) => remote.cancelClass(...args),
  });
}
