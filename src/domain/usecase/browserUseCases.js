import { assertRepository } from '../repository/contract.js';
import { BROWSER_OPERATIONS } from '../repository/browserRepository.js';
export function createBrowserUseCases(repository) {
  assertRepository(repository, BROWSER_OPERATIONS, 'browser');

  return Object.freeze({
    readBrowserConsent: (...args) => repository.readBrowserConsent(...args),
    hasTelemetryConsent: (...args) => repository.hasTelemetryConsent(...args),
    saveBrowserConsent: (...args) => repository.saveBrowserConsent(...args),
    requestBrowserNotifications: (...args) => repository.requestBrowserNotifications(...args),
    createBellAudio: (...args) => repository.createBellAudio(...args),
  });
}
