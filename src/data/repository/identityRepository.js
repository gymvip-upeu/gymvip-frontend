import { assertRepository } from '../../domain/repository/contract.js';
import { IDENTITY_OPERATIONS } from '../../domain/repository/identityRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createIdentityRepository(remote) {
  assertRepository(remote, IDENTITY_OPERATIONS, 'identity');
  return Object.freeze(Object.fromEntries(IDENTITY_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
