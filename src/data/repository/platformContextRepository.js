import { assertRepository } from '../../domain/repository/contract.js';
import { PLATFORM_CONTEXT_OPERATIONS } from '../../domain/repository/platformContextRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createPlatformContextRepository(remote) {
  assertRepository(remote, PLATFORM_CONTEXT_OPERATIONS, 'platformContext');
  return Object.freeze(Object.fromEntries(PLATFORM_CONTEXT_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
