import { assertRepository } from '../repository/contract.js';
import { PLATFORM_CONTEXT_OPERATIONS } from '../repository/platformContextRepository.js';


/** Application actions depend only on the platformContext port, never on HTTP or React. */
export function createPlatformContextUseCases(repository) {
  assertRepository(repository, PLATFORM_CONTEXT_OPERATIONS, 'platformContext');

  return Object.freeze({
    listPlatformCompanyOptions: (...args) => repository.listPlatformCompanyOptions(...args),
    listPlatformBranchOptions: (...args) => repository.listPlatformBranchOptions(...args),
  });
}
