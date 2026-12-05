import { assertRepository } from '../../domain/repository/contract.js';
import { SUPPLEMENT_STOCK_OPERATIONS } from '../../domain/repository/supplementStockRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createSupplementStockRepository(remote) {
  assertRepository(remote, SUPPLEMENT_STOCK_OPERATIONS, 'supplementStock');
  return Object.freeze(Object.fromEntries(SUPPLEMENT_STOCK_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
