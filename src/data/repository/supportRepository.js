import { assertRepository } from '../../domain/repository/contract.js';
import { SUPPORT_OPERATIONS } from '../../domain/repository/supportRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createSupportRepository(remote) {
  assertRepository(remote, SUPPORT_OPERATIONS, 'support');
  return Object.freeze(Object.fromEntries(SUPPORT_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
