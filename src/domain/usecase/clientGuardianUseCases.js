import { assertRepository } from '../repository/contract.js';
import { CLIENT_GUARDIAN_OPERATIONS } from '../repository/clientGuardianRepository.js';


/** Application actions depend only on the clientGuardian port, never on HTTP or React. */
export function createClientGuardianUseCases(repository) {
  assertRepository(repository, CLIENT_GUARDIAN_OPERATIONS, 'clientGuardian');

  return Object.freeze({
    getClientGuardiansApi: (...args) => repository.getClientGuardiansApi(...args),
    registerGuardianApi: (...args) => repository.registerGuardianApi(...args),
    deleteGuardianApi: (...args) => repository.deleteGuardianApi(...args),
  });
}
