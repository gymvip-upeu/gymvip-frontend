import { assertRepository } from '../../domain/repository/contract.js';
import { DASHBOARD_OPERATIONS } from '../../domain/repository/dashboardRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createDashboardRepository(remote) {
  assertRepository(remote, DASHBOARD_OPERATIONS, 'dashboard');
  return Object.freeze(Object.fromEntries(DASHBOARD_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
