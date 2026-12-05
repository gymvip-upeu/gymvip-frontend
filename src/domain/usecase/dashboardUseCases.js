import { assertRepository } from '../repository/contract.js';
import { DASHBOARD_OPERATIONS } from '../repository/dashboardRepository.js';


/** Application actions depend only on the dashboard port, never on HTTP or React. */
export function createDashboardUseCases(repository) {
  assertRepository(repository, DASHBOARD_OPERATIONS, 'dashboard');

  return Object.freeze({
    fetchDashboardMetrics: (...args) => repository.fetchDashboardMetrics(...args),
  });
}
