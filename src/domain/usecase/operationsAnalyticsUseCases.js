import { assertRepository } from '../repository/contract.js';
import { OPERATIONS_ANALYTICS_OPERATIONS } from '../repository/operationsAnalyticsRepository.js';
import { analyticsScope, analyticsQuery } from '../model/operationsAnalytics.js';
export function createOperationsAnalyticsUseCases(repository) {
  assertRepository(repository, OPERATIONS_ANALYTICS_OPERATIONS, 'operationsAnalytics');
  return Object.freeze({ report: (scope, query, today, token, signal) => repository.report(analyticsScope(scope), analyticsQuery(query, today), token, signal) });
}
