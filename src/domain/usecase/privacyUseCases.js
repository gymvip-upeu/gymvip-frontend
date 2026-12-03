import { assertRepository } from '../repository/contract.js';
import { PRIVACY_OPERATIONS } from '../repository/privacyRepository.js';


/** Application actions depend only on the privacy port, never on HTTP or React. */
export function createPrivacyUseCases(repository) {
  assertRepository(repository, PRIVACY_OPERATIONS, 'privacy');

  return Object.freeze({
    listPrivacyRequests: (...args) => repository.listPrivacyRequests(...args),
    reviewPrivacyRequest: (...args) => repository.reviewPrivacyRequest(...args),
  });
}
