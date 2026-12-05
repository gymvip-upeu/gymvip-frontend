import { assertRepository } from '../repository/contract.js';
import { JORGE_OPERATIONS } from '../repository/jorgeRepository.js';


/** Application actions depend only on the jorge port, never on HTTP or React. */
export function createJorgeUseCases(repository) {
  assertRepository(repository, JORGE_OPERATIONS, 'jorge');

  return Object.freeze({
    updateClient: (...args) => repository.updateClient(...args),
    clientChanges: (...args) => repository.clientChanges(...args),
    verifyCoverage: (...args) => repository.verifyCoverage(...args),
    listCoverage: (...args) => repository.listCoverage(...args),
  });
}
