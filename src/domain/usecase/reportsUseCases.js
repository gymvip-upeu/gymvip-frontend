import { assertRepository } from '../repository/contract.js';
import { REPORTS_OPERATIONS } from '../repository/reportsRepository.js';


/** Application actions depend only on the reports port, never on HTTP or React. */
export function createReportsUseCases(repository) {
  assertRepository(repository, REPORTS_OPERATIONS, 'reports');

  return Object.freeze({
    reportQuery: (...args) => repository.reportQuery(...args),
    getReportApi: (...args) => repository.getReportApi(...args),
    exportReportApi: (...args) => repository.exportReportApi(...args),
  });
}
