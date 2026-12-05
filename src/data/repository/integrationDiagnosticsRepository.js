import { assertRepository } from '../../domain/repository/contract.js';
import { INTEGRATION_DIAGNOSTICS_OPERATIONS } from '../../domain/repository/integrationDiagnosticsRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createIntegrationDiagnosticsRepository(remote) {
  assertRepository(remote, INTEGRATION_DIAGNOSTICS_OPERATIONS, 'integrationDiagnostics');
  return Object.freeze(Object.fromEntries(INTEGRATION_DIAGNOSTICS_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
