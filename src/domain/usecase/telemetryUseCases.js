import { assertRepository } from '../repository/contract.js';
import { TELEMETRY_OPERATIONS } from '../repository/telemetryRepository.js';
export function createTelemetryUseCases(repository) {
  assertRepository(repository, TELEMETRY_OPERATIONS, 'telemetry');

  return Object.freeze({
    initSentry: (...args) => repository.initSentry(...args),
    syncSentryConsent: (...args) => repository.syncSentryConsent(...args),
    setSentryUser: (...args) => repository.setSentryUser(...args),
    clearSentryUser: (...args) => repository.clearSentryUser(...args),
    addSentryBreadcrumb: (...args) => repository.addSentryBreadcrumb(...args),
    captureSentryException: (...args) => repository.captureSentryException(...args),
    triggerSentryTestVerification: (...args) => repository.triggerSentryTestVerification(...args),
  });
}
