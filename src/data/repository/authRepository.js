import { assertRepository } from '../../domain/repository/contract.js';
import { AUTH_OPERATIONS } from '../../domain/repository/authRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createAuthRepository(remote) {
  assertRepository(remote, AUTH_OPERATIONS, 'auth');
  return Object.freeze(Object.fromEntries(AUTH_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
