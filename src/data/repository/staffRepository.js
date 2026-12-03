import { assertRepository } from '../../domain/repository/contract.js';
import { STAFF_OPERATIONS } from '../../domain/repository/staffRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createStaffRepository(remote) {
  assertRepository(remote, STAFF_OPERATIONS, 'staff');
  return Object.freeze(Object.fromEntries(STAFF_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
