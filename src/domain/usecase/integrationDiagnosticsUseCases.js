import { assertRepository } from '../repository/contract.js';
import { INTEGRATION_DIAGNOSTICS_OPERATIONS } from '../repository/integrationDiagnosticsRepository.js';


/** Application actions depend only on the integrationDiagnostics port, never on HTTP or React. */
export function createIntegrationDiagnosticsUseCases(repository) {
  assertRepository(repository, INTEGRATION_DIAGNOSTICS_OPERATIONS, 'integrationDiagnostics');

  return Object.freeze({
    getIntegrationDiagnostics: (...args) => repository.getIntegrationDiagnostics(...args),
    checkIntegrationProvider: (...args) => repository.checkIntegrationProvider(...args),
  });
}
