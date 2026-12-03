import { assertRepository } from '../../domain/repository/contract.js';
import { CLIENT_OPERATIONS } from '../../domain/repository/clientRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createClientRepository(remote) {
  assertRepository(remote, CLIENT_OPERATIONS, 'client');
  return Object.freeze(Object.fromEntries(CLIENT_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
