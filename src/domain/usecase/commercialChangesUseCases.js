import { assertRepository } from '../repository/contract.js';
import { COMMERCIAL_CHANGES_OPERATIONS } from '../repository/commercialChangesRepository.js';


/** Application actions depend only on the commercialChanges port, never on HTTP or React. */
export function createCommercialChangesUseCases(repository) {
  assertRepository(repository, COMMERCIAL_CHANGES_OPERATIONS, 'commercialChanges');

  return Object.freeze({
    listCommercialChanges: (...args) => repository.listCommercialChanges(...args),
    proposeCommercialChange: (...args) => repository.proposeCommercialChange(...args),
    acceptCommercialChange: (...args) => repository.acceptCommercialChange(...args),
    questionCommercialChange: (...args) => repository.questionCommercialChange(...args),
    reconcileMembershipFee: (...args) => repository.reconcileMembershipFee(...args),
    recordMembershipRefund: (...args) => repository.recordMembershipRefund(...args),
    listCommercialNotices: (...args) => repository.listCommercialNotices(...args),
  });
}
