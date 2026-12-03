import { assertRepository } from '../../domain/repository/contract.js';
import { INBOX_OPERATIONS } from '../../domain/repository/inboxRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createInboxRepository(remote) {
  assertRepository(remote, INBOX_OPERATIONS, 'inbox');
  return Object.freeze(Object.fromEntries(INBOX_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
