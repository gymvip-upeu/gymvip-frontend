import { assertRepository } from '../../domain/repository/contract.js';
import { PRIVACY_OPERATIONS } from '../../domain/repository/privacyRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createPrivacyRepository(remote) {
  assertRepository(remote, PRIVACY_OPERATIONS, 'privacy');
  return Object.freeze(Object.fromEntries(PRIVACY_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
