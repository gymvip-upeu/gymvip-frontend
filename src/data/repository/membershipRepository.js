import { assertRepository } from '../../domain/repository/contract.js';
import { MEMBERSHIP_OPERATIONS } from '../../domain/repository/membershipRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createMembershipRepository(remote) {
  assertRepository(remote, MEMBERSHIP_OPERATIONS, 'membership');
  return Object.freeze(Object.fromEntries(MEMBERSHIP_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
