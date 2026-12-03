import { assertRepository } from '../../domain/repository/contract.js';
import { MEMBER_OPERATIONS } from '../../domain/repository/memberRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createMemberRepository(remote) {
  assertRepository(remote, MEMBER_OPERATIONS, 'member');
  return Object.freeze(Object.fromEntries(MEMBER_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
