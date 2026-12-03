import { assertRepository } from '../../domain/repository/contract.js';
import { PROFILE_MEDIA_OPERATIONS } from '../../domain/repository/profileMediaRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createProfileMediaRepository(remote) {
  assertRepository(remote, PROFILE_MEDIA_OPERATIONS, 'profileMedia');
  return Object.freeze(Object.fromEntries(PROFILE_MEDIA_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
