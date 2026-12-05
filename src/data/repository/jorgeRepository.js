import { assertRepository } from '../../domain/repository/contract.js';
import { JORGE_OPERATIONS } from '../../domain/repository/jorgeRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createJorgeRepository(remote) {
  assertRepository(remote, JORGE_OPERATIONS, 'jorge');
  return Object.freeze(Object.fromEntries(JORGE_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
