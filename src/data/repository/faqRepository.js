import { assertRepository } from '../../domain/repository/contract.js';
import { FAQ_OPERATIONS } from '../../domain/repository/faqRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createFaqRepository(remote) {
  assertRepository(remote, FAQ_OPERATIONS, 'faq');
  return Object.freeze(Object.fromEntries(FAQ_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
