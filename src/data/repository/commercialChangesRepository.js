import { assertRepository } from '../../domain/repository/contract.js';
import { COMMERCIAL_CHANGES_OPERATIONS } from '../../domain/repository/commercialChangesRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createCommercialChangesRepository(remote) {
  assertRepository(remote, COMMERCIAL_CHANGES_OPERATIONS, 'commercialChanges');
  return Object.freeze(Object.fromEntries(COMMERCIAL_CHANGES_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
