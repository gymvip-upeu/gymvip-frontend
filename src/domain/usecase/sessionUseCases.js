import { assertRepository } from '../repository/contract.js';
import { SESSION_OPERATIONS } from '../repository/sessionRepository.js';
export function createSessionUseCases(repository) {
 assertRepository(repository, SESSION_OPERATIONS, 'session');
 return Object.freeze({
  registerUnauthorizedHandler: (...args) => repository.registerUnauthorizedHandler(...args),
  setOperationalRequestScope: (...args) => repository.setOperationalRequestScope(...args),
  sessionHasEnded: (...args) => repository.sessionHasEnded(...args),
  readCurrentSession: (...args) => repository.readCurrentSession(...args),
  saveCurrentSession: (...args) => repository.saveCurrentSession(...args),
  clearCurrentSession: (...args) => repository.clearCurrentSession(...args),
  takeLegacySessionToken: (...args) => repository.takeLegacySessionToken(...args),
  recordSessionActivity: (...args) => repository.recordSessionActivity(...args),
 });
}
