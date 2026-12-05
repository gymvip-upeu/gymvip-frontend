import { assertRepository } from '../repository/contract.js';
import { PROFILE_MEDIA_OPERATIONS } from '../repository/profileMediaRepository.js';


/** Application actions depend only on the profileMedia port, never on HTTP or React. */
export function createProfileMediaUseCases(repository) {
  assertRepository(repository, PROFILE_MEDIA_OPERATIONS, 'profileMedia');

  return Object.freeze({
    isProtectedProfileImage: src => repository.isProtectedProfileImage(src),
    validateImage: (...args) => repository.validateImage(...args),
    uploadAvatar: (...args) => repository.uploadAvatar(...args),
    uploadCommercialImage: (...args) => repository.uploadCommercialImage(...args),
    loadProfileImage: (...args) => repository.loadProfileImage(...args),
    requestEmailChange: (...args) => repository.requestEmailChange(...args),
    confirmEmailChange: (...args) => repository.confirmEmailChange(...args),
  });
}
