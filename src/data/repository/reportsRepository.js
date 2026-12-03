import { assertRepository } from '../../domain/repository/contract.js';
import { REPORTS_OPERATIONS } from '../../domain/repository/reportsRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createReportsRepository(remote) {
  assertRepository(remote, REPORTS_OPERATIONS, 'reports');
  return Object.freeze(Object.fromEntries(REPORTS_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
