import { assertRepository } from '../../domain/repository/contract.js';
import { CLIENT_GUARDIAN_OPERATIONS } from '../../domain/repository/clientGuardianRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createClientGuardianRepository(remote) {
  assertRepository(remote, CLIENT_GUARDIAN_OPERATIONS, 'clientGuardian');
  return Object.freeze(Object.fromEntries(CLIENT_GUARDIAN_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
