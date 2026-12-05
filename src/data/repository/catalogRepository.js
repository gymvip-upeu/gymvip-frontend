import { assertRepository } from '../../domain/repository/contract.js';
import { CATALOG_OPERATIONS } from '../../domain/repository/catalogRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createCatalogRepository(remote) {
  assertRepository(remote, CATALOG_OPERATIONS, 'catalog');
  return Object.freeze(Object.fromEntries(CATALOG_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
