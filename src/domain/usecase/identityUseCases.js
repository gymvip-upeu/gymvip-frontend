import { assertRepository } from '../repository/contract.js';
import { IDENTITY_OPERATIONS } from '../repository/identityRepository.js';


/** Application actions depend only on the identity port, never on HTTP or React. */
export function createIdentityUseCases(repository) {
  assertRepository(repository, IDENTITY_OPERATIONS, 'identity');

  return Object.freeze({
    lookupDniApi: (...args) => repository.lookupDniApi(...args),
  });
}
