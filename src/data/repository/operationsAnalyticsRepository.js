import { assertRepository } from '../../domain/repository/contract.js';
import { OPERATIONS_ANALYTICS_OPERATIONS } from '../../domain/repository/operationsAnalyticsRepository.js';
import { mapOperationsAnalytics } from '../mapper/operationsAnalyticsMapper.js';
export function createOperationsAnalyticsRepository(remote) {
  assertRepository(remote, OPERATIONS_ANALYTICS_OPERATIONS, 'operationsAnalyticsRemote');
  return Object.freeze({ report: async (scope, query, token, signal) => mapOperationsAnalytics(await remote.report(scope, query, token, signal), scope, query) });
}
