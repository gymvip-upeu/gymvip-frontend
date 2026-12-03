import { assertRepository } from '../../domain/repository/contract.js';
import { FACILITY_OPERATIONS } from '../../domain/repository/facilityRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createFacilityRepository(remote) {
  assertRepository(remote, FACILITY_OPERATIONS, 'facility');
  return Object.freeze(Object.fromEntries(FACILITY_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
