import { assertRepository } from '../../domain/repository/contract.js';
import { SUPPLEMENT_ORDER_OPERATIONS } from '../../domain/repository/supplementOrderRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createSupplementOrderRepository(remote) {
  assertRepository(remote, SUPPLEMENT_ORDER_OPERATIONS, 'supplementOrder');
  return Object.freeze(Object.fromEntries(SUPPLEMENT_ORDER_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
